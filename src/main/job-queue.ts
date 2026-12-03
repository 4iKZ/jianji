/**
 * 任务队列。
 *
 * 先入先出，一次一个任务。状态机：
 *   queued → transcribing → summarizing → saving → completed
 * 取消进入 cancelled，失败进入 failed，重启后未结束的在途任务为 interrupted。
 *
 * 队列只负责调度与状态读写，阶段推进由 job-runner 承担。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import type {
  CancelJobRequest,
  ErrorCode,
  JobSnapshot,
  Provider,
  RetryJobRequest,
  SubmitJobResult,
  SubmitJobsRequest,
} from '../shared/jobs.ts';
import { deleteTranscript, transcribe } from './elevenlabs.ts';
import { summarize } from './huabase.ts';
import type { JobRecord, JobStore } from './job-store.ts';
import { fingerprint, JobRunner } from './job-runner.ts';
import type { SelectionRegistry } from './selection.ts';

/** 队列依赖，便于注入测试替身。 */
export interface JobQueueDeps {
  store: JobStore;
  selections: SelectionRegistry;
  /** 读取某家服务的凭据；未配置时返回 null */
  getKey: (provider: Provider) => string | null;
  /** 可注入的转写实现 */
  transcribeFn?: typeof transcribe;
  /** 可注入的纪要实现 */
  summarizeFn?: typeof summarize;
  /** 可注入的转写记录删除实现 */
  deleteTranscriptFn?: typeof deleteTranscript;
}

/** 提交结果。 */
export interface SubmitOutcome {
  results: SubmitJobResult[];
}

/** 队列内部条目。 */
interface QueueEntry {
  jobId: string;
  /** 当前尝试标识。变化后，迟到结果作废 */
  attemptId: string;
}

export class JobQueue {
  private readonly deps: JobQueueDeps;
  private readonly runner: JobRunner;
  /** 等待中的任务，按提交顺序 */
  private readonly pending: QueueEntry[] = [];
  /** 正在处理的任务 */
  private running: QueueEntry | null = null;
  /** 正在处理任务的取消信号 */
  private runningAbort: AbortController | null = null;
  /** 已取消的任务 ID。迟到结果不得覆盖这些任务的状态 */
  private readonly cancelledAttempts = new Set<string>();

  constructor(deps: JobQueueDeps) {
    this.deps = deps;
    this.runner = new JobRunner({
      store: deps.store,
      getKey: deps.getKey,
      transcribeFn: deps.transcribeFn ?? transcribe,
      summarizeFn: deps.summarizeFn ?? summarize,
      deleteTranscriptFn: deps.deleteTranscriptFn ?? deleteTranscript,
    });
  }

  private get store(): JobStore {
    return this.deps.store;
  }

  /** 任务快照列表，按创建时间倒序。 */
  list(): JobSnapshot[] {
    return this.store
      .listJobs()
      .map((job) => this.toSnapshot(job))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  private toSnapshot(job: JobRecord): JobSnapshot {
    return {
      jobId: job.jobId,
      meetingId: job.meetingId,
      fileName: job.fileName,
      focus: job.focus,
      status: job.status,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      mayHaveBeenCharged: job.mayHaveBeenCharged,
      ...(job.errorCode ? { errorCode: job.errorCode } : {}),
      ...(job.errorProvider ? { errorProvider: job.errorProvider } : {}),
    };
  }

  /**
   * 提交任务。
   *
   * 相同选择 ID 的重复提交复用同一任务。
   */
  submit(request: SubmitJobsRequest): SubmitOutcome {
    const results: SubmitJobResult[] = [];
    const hasEleven = this.deps.getKey('elevenlabs') !== null;
    const hasHuabase = this.deps.getKey('huabase') !== null;

    for (const selectionId of request.selectionIds) {
      const selection = this.deps.selections.getInternal(selectionId);
      if (!selection) {
        results.push({ selectionId, fileName: '', code: 'INVALID_INPUT' });
        continue;
      }

      // 重复提交复用同一任务
      const existing = this.store
        .listJobs()
        .find((job) => job.selectionId === selectionId && job.status !== 'failed');
      if (existing) {
        results.push({
          selectionId,
          fileName: existing.fileName,
          jobId: existing.jobId,
          meetingId: existing.meetingId,
        });
        continue;
      }

      // 新任务需要两把密钥
      if (!hasEleven || !hasHuabase) {
        results.push({
          selectionId,
          fileName: selection.fileName,
          code: 'MISSING_KEY',
          ...(hasEleven ? {} : { provider: 'elevenlabs' as Provider }),
        });
        continue;
      }

      const jobId = crypto.randomUUID();
      const now = new Date().toISOString();
      const job: JobRecord = {
        schemaVersion: 1,
        jobId,
        meetingId: jobId,
        fileName: selection.fileName,
        focus: request.focus,
        status: 'queued',
        createdAt: now,
        updatedAt: now,
        bytes: selection.bytes,
        durationMs: selection.durationMs,
        mime: selection.mime,
        sha256: selection.sha256,
        selectionId,
        sourcePath: selection.filePath,
        mayHaveBeenCharged: false,
        attemptId: crypto.randomUUID(),
      };

      try {
        // 逐项持久化后才入队
        this.store.writeJob(job);
      } catch {
        results.push({ selectionId, fileName: selection.fileName, code: 'STORAGE_ERROR' });
        continue;
      }

      this.pending.push({ jobId, attemptId: job.attemptId });
      results.push({
        selectionId,
        fileName: job.fileName,
        jobId,
        meetingId: job.meetingId,
      });
    }

    void this.drain();
    return { results };
  }

  /**
   * 取消任务。
   *
   * queued / transcribing / summarizing 可取消；saving 开始后返回 TOO_LATE。
   */
  cancel(request: CancelJobRequest): { ok: true } | { ok: false; code: ErrorCode } {
    const job = this.store.readJob(request.jobId);
    if (!job) return { ok: false, code: 'NOT_FOUND' };
    if (job.status === 'completed') return { ok: false, code: 'TOO_LATE' };
    if (job.status === 'saving') return { ok: false, code: 'TOO_LATE' };
    if (job.status === 'cancelled') return { ok: true };
    if (job.status === 'failed') return { ok: false, code: 'TOO_LATE' };

    // 标记本次尝试作废，迟到结果不得再提交
    this.cancelledAttempts.add(`${job.jobId}:${job.attemptId}`);

    if (this.running?.jobId === job.jobId) {
      this.runningAbort?.abort();
    } else {
      const index = this.pending.findIndex((entry) => entry.jobId === job.jobId);
      if (index >= 0) this.pending.splice(index, 1);
    }

    this.runner.updateJob(job.jobId, {
      status: 'cancelled',
      updatedAt: new Date().toISOString(),
    });
    return { ok: true };
  }

  /**
   * 重试任务。
   *
   * 仅从 failed / cancelled / interrupted 重试，复用同一任务 ID 和会议 ID。
   * 已有逐字稿时忽略源文件；需要重选时，新文件必须与原记录 SHA-256 一致。
   */
  retry(
    request: RetryJobRequest
  ): { ok: true; jobId: string } | { ok: false; code: ErrorCode } {
    const job = this.store.readJob(request.jobId);
    if (!job) return { ok: false, code: 'NOT_FOUND' };
    if (
      job.status !== 'failed' &&
      job.status !== 'cancelled' &&
      job.status !== 'interrupted'
    ) {
      return { ok: false, code: 'INVALID_INPUT' };
    }

    // 有逐字稿检查点时只需要华贝密钥
    if (!job.minutes && this.deps.getKey('huabase') === null) {
      return { ok: false, code: 'MISSING_KEY' };
    }
    // 没有检查点时需要两把密钥
    if (!job.transcript && this.deps.getKey('elevenlabs') === null) {
      return { ok: false, code: 'MISSING_KEY' };
    }

    // 需要重选源文件时校验一致性
    let sourcePath = job.sourcePath;
    const sha256 = job.sha256;
    if (request.selectionId) {
      const selection = this.deps.selections.getInternal(request.selectionId);
      if (!selection) return { ok: false, code: 'INVALID_INPUT' };
      if (selection.sha256 !== job.sha256) {
        return { ok: false, code: 'INVALID_INPUT' };
      }
      sourcePath = selection.filePath;
    } else if (!job.transcript) {
      // 没有逐字稿时必须确认源文件仍然可用
      if (!sourcePath || !fs.existsSync(sourcePath)) {
        return { ok: false, code: 'SOURCE_UNAVAILABLE' };
      }
    }

    const attemptId = crypto.randomUUID();
    this.runner.updateJob(job.jobId, {
      status: 'queued',
      updatedAt: new Date().toISOString(),
      attemptId,
      sourcePath,
      sha256,
      mayHaveBeenCharged: false,
      errorCode: undefined,
      errorProvider: undefined,
    });

    this.pending.push({ jobId: job.jobId, attemptId });
    void this.drain();
    return { ok: true, jobId: job.jobId };
  }

  /** 处理队列中的下一个任务。 */
  private async drain(): Promise<void> {
    if (this.running) return;
    const entry = this.pending.shift();
    if (!entry) return;

    const job = this.store.readJob(entry.jobId);
    if (!job) return this.drain();
    if (job.attemptId !== entry.attemptId) return this.drain();

    this.running = entry;
    const controller = new AbortController();
    this.runningAbort = controller;
    try {
      await this.runner.processJob(job, entry.attemptId, controller.signal, (id, attempt) =>
        this.isStale(id, attempt)
      );
    } catch {
      // 落盘失败等异常不能中断队列或抛出未处理拒绝；
      // 尽量标记失败，写不进去时保留原记录等待重启对账
      try {
        this.runner.failJob(
          entry.jobId,
          entry.attemptId,
          'STORAGE_ERROR',
          undefined,
          (id, attempt) => this.isStale(id, attempt)
        );
      } catch {
        // 记录仍无法写入，保留最近有效版本
      }
    } finally {
      this.running = null;
      this.runningAbort = null;
      void this.drain();
    }
  }

  /** 迟到结果判定：本次尝试已被取消或已被新尝试取代。 */
  private isStale(jobId: string, attemptId: string): boolean {
    if (this.cancelledAttempts.has(`${jobId}:${attemptId}`)) return true;
    const current = this.store.readJob(jobId);
    if (!current) return true;
    return current.attemptId !== attemptId;
  }

  /**
   * 启动时处理待删除的转写记录。
   *
   * 只处理已知 ID 的记录，最多尝试一次。
   */
  async processPendingCleanups(): Promise<void> {
    const elevenKey = this.deps.getKey('elevenlabs');
    if (!elevenKey) return;

    for (const job of this.store.listJobs()) {
      const cleanup = job.cleanup;
      if (!cleanup?.transcriptionId) continue;
      if (cleanup.status === 'deleted') continue;
      if (cleanup.attempts > 1) continue;
      if (cleanup.keyFingerprint !== fingerprint(elevenKey)) continue;

      await this.runner.scheduleCleanup(job.jobId, cleanup.transcriptionId, elevenKey);
    }
  }
}
