/**
 * 单个任务的执行流程。
 *
 * 从 job-queue.ts 拆出，负责：
 *   transcribing → summarizing → saving → completed 的阶段推进
 *   检查点落盘、失败分类与会议文件写入
 *
 * 取消与超时使用独立的取消信号和尝试标识，迟到结果只能触发清理，
 * 不得覆盖任务状态。两个收费接口都不自动重发。
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import type { ErrorCode, Provider } from '../shared/jobs.ts';
import { extensionForFile, hashFile } from './audio.ts';
import type { deleteTranscript, transcribe } from './elevenlabs.ts';
import type { summarize } from './huabase.ts';
import type { JobRecord, JobStore, JobTimings } from './job-store.ts';
import { stripCompletedJob } from './job-records.ts';

/** 转写模型标识。 */
export const MODEL_TRANSCRIPTION = 'scribe_v2';

/** 纪要模型标识。 */
export const MODEL_SUMMARIZATION = 'qwen3.8-27b';

/** 执行器依赖。 */
export interface JobRunnerDeps {
  store: JobStore;
  getKey: (provider: Provider) => string | null;
  transcribeFn: typeof transcribe;
  summarizeFn: typeof summarize;
  deleteTranscriptFn: typeof deleteTranscript;
}

/** 从异常中读取错误码。 */
export function readErrorCode(err: unknown): ErrorCode {
  const code = (err as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && KNOWN_ERROR_CODES.has(code as ErrorCode)) {
    return code as ErrorCode;
  }
  return 'SERVICE_ERROR';
}

/** 从异常中读取已取得的转写记录 ID。 */
function readErrorTranscriptionId(err: unknown): string | null {
  const value = (err as { transcriptionId?: unknown } | null)?.transcriptionId;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** 已知错误码集合。 */
const KNOWN_ERROR_CODES = new Set<ErrorCode>([
  'INVALID_INPUT',
  'UNSUPPORTED_AUDIO',
  'FILE_LIMIT_EXCEEDED',
  'SOURCE_UNAVAILABLE',
  'MISSING_KEY',
  'INVALID_KEY',
  'REGION_RESTRICTED',
  'QUOTA_EXHAUSTED',
  'RATE_LIMITED',
  'NETWORK',
  'TIMEOUT',
  'NO_SPEECH',
  'INVALID_MODEL_OUTPUT',
  'STORAGE_ERROR',
  'NOT_FOUND',
  'TOO_LATE',
  'SERVICE_ERROR',
]);

export class JobRunner {
  private readonly deps: JobRunnerDeps;

  constructor(deps: JobRunnerDeps) {
    this.deps = deps;
  }

  private get store(): JobStore {
    return this.deps.store;
  }

  /** 合并补丁并写回任务记录。 */
  updateJob(jobId: string, patch: Partial<JobRecord>): void {
    const job = this.store.readJob(jobId);
    if (!job) return;
    const next: JobRecord = { ...job, ...patch };
    // undefined 字段不会出现在 JSON 中，需要显式清除
    if (patch.errorCode === undefined && job.errorCode !== undefined) delete next.errorCode;
    if (patch.errorProvider === undefined && job.errorProvider !== undefined) {
      delete next.errorProvider;
    }
    this.store.writeJob(next);
  }

  /**
   * 执行单个任务的完整流程。
   */
  async processJob(
    job: JobRecord,
    attemptId: string,
    signal: AbortSignal,
    isStale: (jobId: string, attemptId: string) => boolean
  ): Promise<void> {
    const jobId = job.jobId;
    // 阶段耗时在多次 updateJob 之间累积，避免后一次写入覆盖前一次
    let timings: JobTimings = { ...job.timings };

    // 已有纪要检查点时直接写盘，无需密钥
    if (job.minutes) {
      this.persistMeeting(job, attemptId, isStale);
      return;
    }

    // 逐字稿检查点。已有时只需要华贝密钥
    let transcript = job.transcript ?? null;
    let segments = transcript?.segments ?? null;

    if (!segments) {
      const elevenKey = this.deps.getKey('elevenlabs');
      if (!elevenKey) {
        this.failJob(jobId, attemptId, 'MISSING_KEY', 'elevenlabs', isStale);
        return;
      }
      if (!job.sourcePath || !fs.existsSync(job.sourcePath)) {
        this.failJob(jobId, attemptId, 'SOURCE_UNAVAILABLE', undefined, isStale);
        return;
      }

      this.updateJob(jobId, {
        status: 'transcribing',
        updatedAt: new Date().toISOString(),
      });

      // 开始上传前复核源文件，避免把已变更的内容发给收费接口
      let currentSha256: string;
      try {
        currentSha256 = await hashFile(job.sourcePath);
      } catch {
        this.failJob(jobId, attemptId, 'SOURCE_UNAVAILABLE', undefined, isStale);
        return;
      }
      if (isStale(jobId, attemptId)) return;
      if (currentSha256 !== job.sha256) {
        this.failJob(jobId, attemptId, 'INVALID_INPUT', undefined, isStale);
        return;
      }

      const startedAt = Date.now();
      try {
        const result = await this.deps.transcribeFn(
          job.sourcePath,
          job.mime,
          `${jobId}${extensionForFile(job.sourcePath)}`,
          elevenKey,
          { signal, audioDurationMs: job.durationMs }
        );

        // 迟到的结果只能触发清理，不得提交
        if (isStale(jobId, attemptId)) {
          if (result.transcriptionId) {
            await this.scheduleCleanup(jobId, result.transcriptionId, elevenKey);
          }
          return;
        }

        // 先存逐字稿检查点，再调用纪要
        transcript = {
          segments: result.segments,
          transcriptionId: result.transcriptionId ?? undefined,
          processedAudioMs: result.processedAudioMs ?? undefined,
          requestMeta: result.requestMeta,
        };
        timings = { ...timings, transcriptionMs: Date.now() - startedAt };
        this.updateJob(jobId, {
          transcript,
          timings,
          updatedAt: new Date().toISOString(),
        });
        segments = result.segments;

        if (result.transcriptionId) {
          await this.scheduleCleanup(jobId, result.transcriptionId, elevenKey);
        }
      } catch (err) {
        // 已取得转写记录 ID 的失败路径同样需要清理
        const transcriptionId = readErrorTranscriptionId(err);
        if (transcriptionId) {
          await this.scheduleCleanup(jobId, transcriptionId, elevenKey);
        }
        if (isStale(jobId, attemptId)) return;
        this.failJob(jobId, attemptId, readErrorCode(err), 'elevenlabs', isStale);
        return;
      }
    }

    if (!segments || !transcript || isStale(jobId, attemptId)) return;

    const huabaseKey = this.deps.getKey('huabase');
    if (!huabaseKey) {
      this.failJob(jobId, attemptId, 'MISSING_KEY', 'huabase', isStale);
      return;
    }

    this.updateJob(jobId, {
      status: 'summarizing',
      updatedAt: new Date().toISOString(),
    });

    const startedAt = Date.now();
    let minutes;
    try {
      const result = await this.deps.summarizeFn(segments, job.focus, huabaseKey, { signal });
      if (isStale(jobId, attemptId)) return;
      minutes = result.minutes;
      timings = {
        ...timings,
        summarizationMs: Date.now() - startedAt,
        ...(result.usage ? { tokenUsage: result.usage } : {}),
      };
      // 纪要通过校验后先落到任务检查点，逐字稿检查点原样保留
      this.updateJob(jobId, {
        minutes,
        transcript,
        timings,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      if (isStale(jobId, attemptId)) return;
      this.failJob(jobId, attemptId, readErrorCode(err), 'huabase', isStale);
      return;
    }

    if (!minutes) return;

    this.updateJob(jobId, {
      status: 'saving',
      updatedAt: new Date().toISOString(),
    });
    this.persistMeeting(job, attemptId, isStale, minutes);
  }

  /** 写入会议文件并把任务标记为完成。 */
  private persistMeeting(
    job: JobRecord,
    attemptId: string,
    isStale: (jobId: string, attemptId: string) => boolean,
    minutes?: JobRecord['minutes']
  ): void {
    const current = this.store.readJob(job.jobId);
    if (!current) return;
    const finalMinutes = minutes ?? current.minutes;
    if (!finalMinutes) return;
    if (isStale(job.jobId, attemptId)) return;

    const now = new Date().toISOString();
    try {
      this.store.writeMeeting({
        schemaVersion: 1,
        meetingId: current.meetingId,
        jobId: current.jobId,
        title: current.fileName.replace(/\.[^.]+$/, ''),
        fileName: current.fileName,
        mime: current.mime,
        durationMs: current.durationMs,
        createdAt: current.createdAt,
        transcript: current.transcript?.segments ?? [],
        minutes: finalMinutes,
        generation: {
          transcriptionModel: MODEL_TRANSCRIPTION,
          minutesModel: MODEL_SUMMARIZATION,
          transcriptionDurationMs: current.timings?.transcriptionMs ?? 0,
          summarizationDurationMs: current.timings?.summarizationMs ?? 0,
          createdAt: now,
          ...(current.timings?.tokenUsage ? { tokenUsage: current.timings.tokenUsage } : {}),
          ...(current.transcript?.processedAudioMs !== undefined
            ? { processedAudioMs: current.transcript.processedAudioMs }
            : {}),
        },
      });
    } catch {
      // 磁盘失败时保留最近有效检查点，重试保存无需重新生成
      this.failJob(job.jobId, attemptId, 'STORAGE_ERROR', undefined, isStale);
      return;
    }

    // 完成后清理源路径与重复的逐字稿/纪要，保留幂等任务标记与清理记录
    const latest = this.store.readJob(job.jobId);
    if (latest) this.store.writeJob(stripCompletedJob(latest));
  }

  /** 标记任务失败。 */
  failJob(
    jobId: string,
    attemptId: string,
    code: ErrorCode,
    provider: Provider | undefined,
    isStale: (jobId: string, attemptId: string) => boolean
  ): void {
    if (isStale(jobId, attemptId)) return;
    const current = this.store.readJob(jobId);
    if (!current) return;
    const patch: Partial<JobRecord> = {
      status: 'failed',
      errorCode: code,
      updatedAt: new Date().toISOString(),
    };
    if (provider) patch.errorProvider = provider;
    // 结果未知的收费请求可能已计费
    if (
      (code === 'TIMEOUT' || code === 'NETWORK' || code === 'SERVICE_ERROR') &&
      (current.status === 'transcribing' || current.status === 'summarizing')
    ) {
      patch.mayHaveBeenCharged = true;
    }
    this.updateJob(jobId, patch);
  }

  /**
   * 安排转写记录清理。
   *
   * 失败时保留 ID 与凭据不可逆指纹，下次启动或后续成功请求后至多尝试一次。
   */
  async scheduleCleanup(
    jobId: string,
    transcriptionId: string,
    apiKey: string
  ): Promise<void> {
    const current = this.store.readJob(jobId);
    if (!current) return;
    const cleanup = {
      transcriptionId,
      keyFingerprint: fingerprint(apiKey),
      attempts: (current.cleanup?.transcriptionId === transcriptionId ? current.cleanup.attempts : 0) + 1,
    };
    this.updateJob(jobId, { cleanup: { ...cleanup, status: 'pending' } });

    let result: { status: 'deleted' | 'unknown'; reason?: string };
    try {
      result = await this.deps.deleteTranscriptFn(transcriptionId, apiKey);
    } catch {
      result = { status: 'unknown', reason: '请求失败，结果未知' };
    }

    if (this.store.readJob(jobId)?.cleanup?.transcriptionId !== transcriptionId) return;
    this.updateJob(jobId, {
      cleanup: {
        ...cleanup,
        status: result.status === 'deleted' ? 'deleted' : 'unknown',
      },
      ...(result.status === 'unknown' ? { updatedAt: new Date().toISOString() } : {}),
    });
  }
}

/** 凭据不可逆指纹。 */
export function fingerprint(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex').slice(0, 16);
}
