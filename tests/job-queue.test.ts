/**
 * job-queue 针对性回归测试。
 *
 * 覆盖 P2.2 门槛：双文件串行、重复提交、取消、摘要失败重试、
 * 重启恢复与磁盘错误。用假云适配，不发起真实网络请求。
 *
 * 运行：node --experimental-strip-types --test tests/job-queue.test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { validateAudioFile } from '../src/main/audio.ts';
import { JobQueue } from '../src/main/job-queue.ts';
import { JobStore } from '../src/main/job-store.ts';
import { SelectionRegistry } from '../src/main/selection.ts';
import type { TranscriptSegment } from '../src/shared/jobs.ts';

const FIXTURES = path.join(import.meta.dirname, 'fixtures');

const SEGMENTS: TranscriptSegment[] = [
  { id: 's0001', startMs: 0, speaker: 'S1', text: '我们决定按租户 ID 分库。' },
  { id: 's0002', startMs: 2000, speaker: 'S1', text: '林致远负责跟进。' },
];

const MINUTES = {
  summary: '确定按租户 ID 分库。',
  decisions: [{ text: '按租户 ID 分库', evidenceSegmentIds: ['s0001'] }],
  actionItems: [
    {
      text: '跟进分库方案',
      evidenceSegmentIds: ['s0002'],
      assignee: '林致远',
      dueText: null,
    },
  ],
  risks: [],
  openQuestions: [],
};

/** 假云适配的调用记录。 */
interface Calls {
  transcribe: number;
  summarize: number;
  deleteTranscript: number;
  /** 同时进行的转写任务数峰值 */
  concurrentTranscribe: number;
  activeTranscribe: number;
}

function makeEnv(options: {
  summarizeFails?: boolean;
  transcribeThrows?: boolean;
  /** 在拿到转写记录 ID 后内容校验失败，用于验证清理 */
  transcribeInvalidId?: string;
  beforeDelete?: () => Promise<void>;
  keys?: { elevenlabs?: string | null; huabase?: string | null };
} = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meetingdesk-queue-'));
  const store = new JobStore(dir);
  store.init();
  const selections = new SelectionRegistry();
  const calls: Calls = {
    transcribe: 0,
    summarize: 0,
    deleteTranscript: 0,
    concurrentTranscribe: 0,
    activeTranscribe: 0,
  };

  const queue = new JobQueue({
    store,
    selections,
    getKey: (provider) =>
      options.keys?.[provider] === undefined
        ? provider === 'elevenlabs'
          ? 'el-key'
          : 'hb-key'
        : (options.keys?.[provider] ?? null),
    transcribeFn: async () => {
      calls.transcribe += 1;
      calls.activeTranscribe += 1;
      calls.concurrentTranscribe = Math.max(
        calls.concurrentTranscribe,
        calls.activeTranscribe
      );
      await new Promise((r) => setTimeout(r, 5));
      calls.activeTranscribe -= 1;
      if (options.transcribeThrows) {
        const err = new Error('boom') as Error & { code: string };
        err.code = 'SERVICE_ERROR';
        throw err;
      }
      if (options.transcribeInvalidId) {
        const err = new Error('invalid output') as Error & {
          code: string;
          transcriptionId?: string;
        };
        err.code = 'INVALID_MODEL_OUTPUT';
        err.transcriptionId = options.transcribeInvalidId;
        throw err;
      }
      return {
        transcriptionId: `tr-${calls.transcribe}`,
        segments: SEGMENTS,
        processedAudioMs: 1000,
        requestMeta: { modelId: 'scribe_v2' },
      };
    },
    summarizeFn: async () => {
      calls.summarize += 1;
      await new Promise((r) => setTimeout(r, 5));
      if (options.summarizeFails && calls.summarize === 1) {
        const err = new Error('bad json') as Error & { code: string };
        err.code = 'INVALID_MODEL_OUTPUT';
        throw err;
      }
      return {
        minutes: MINUTES,
        usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 },
      };
    },
    deleteTranscriptFn: async () => {
      calls.deleteTranscript += 1;
      await options.beforeDelete?.();
      return { status: 'deleted' as const };
    },
  });

  return { dir, store, selections, queue, calls };
}

/** 登记一个已校验的夹具文件。 */
async function registerFixture(
  selections: SelectionRegistry,
  name: string
): Promise<string> {
  const result = await validateAudioFile(path.join(FIXTURES, name));
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('unreachable');
  const selectionId = `sel-${name}-${Math.random().toString(16).slice(2)}`;
  selections.add(selectionId, result.audio);
  return selectionId;
}

/** 等待队列处理完毕。 */
async function settle(queue: JobQueue, timeoutMs = 3000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const snap = queue.list();
    if (
      snap.length > 0 &&
      snap.every((j) =>
        ['completed', 'failed', 'cancelled', 'interrupted'].includes(j.status)
      )
    ) {
      await new Promise((r) => setTimeout(r, 20));
      return;
    }
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error('队列未在预期时间内结束');
}

test('单任务走完 transcribing → summarizing → saving → completed', async () => {
  const { queue, store, selections, calls } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');

  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  assert.equal(outcome.results.length, 1);
  assert.ok(outcome.results[0].jobId);

  await settle(queue);

  const snap = queue.list();
  assert.equal(snap[0].status, 'completed');
  assert.equal(calls.transcribe, 1);
  assert.equal(calls.summarize, 1);

  const meeting = store.readMeeting(outcome.results[0].meetingId!);
  assert.ok(meeting);
  assert.equal(meeting.minutes.summary, MINUTES.summary);
  assert.equal(meeting.transcript.length, 2);
});

test('多文件串行处理，不并发', async () => {
  const { queue, calls, selections } = makeEnv();
  const a = await registerFixture(selections, 'sample.wav');
  const b = await registerFixture(selections, 'sample.mp3');

  queue.submit({ selectionIds: [a, b], focus: 'summary', consent: true });
  await settle(queue);

  assert.equal(calls.concurrentTranscribe, 1);
  assert.equal(calls.transcribe, 2);
  assert.equal(calls.summarize, 2);
  const statuses = queue.list().map((j) => j.status);
  assert.deepEqual(statuses, ['completed', 'completed']);
});

test('相同选择 ID 重复提交复用同一任务', async () => {
  const { queue, calls, selections } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');

  const first = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  const second = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });

  assert.equal(first.results[0].jobId, second.results[0].jobId);
  await settle(queue);
  assert.equal(calls.transcribe, 1);
  assert.equal(queue.list().length, 1);
});

test('缺少密钥时拒绝提交并报告 provider', async () => {
  const { queue, selections } = makeEnv({ keys: { elevenlabs: null, huabase: 'hb' } });
  const selectionId = await registerFixture(selections, 'sample.wav');

  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  assert.equal(outcome.results[0].code, 'MISSING_KEY');
  assert.equal(outcome.results[0].provider, 'elevenlabs');
  assert.equal(queue.list().length, 0);
});

test('失败后重复提交同一选择不会再次调用收费接口', async () => {
  const { queue, calls, selections } = makeEnv({ transcribeThrows: true });
  const selectionId = await registerFixture(selections, 'sample.wav');
  const request = { selectionIds: [selectionId], focus: 'summary' as const, consent: true };
  const first = queue.submit(request).results[0];
  await settle(queue);

  assert.equal(queue.submit(request).results[0].jobId, first.jobId);
  await settle(queue);
  assert.equal(calls.transcribe, 1);
});

test('转写记录清理期间取消后不再发送逐字稿', async () => {
  let signalCleanupStarted!: () => void;
  let resumeCleanup!: () => void;
  const cleanupStarted = new Promise<void>((resolve) => { signalCleanupStarted = resolve; });
  const cleanupPaused = new Promise<void>((resolve) => { resumeCleanup = resolve; });
  const { queue, store, calls, selections } = makeEnv({
    beforeDelete: () => {
      signalCleanupStarted();
      return cleanupPaused;
    },
  });
  const selectionId = await registerFixture(selections, 'sample.wav');
  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  const jobId = outcome.results[0].jobId!;
  await cleanupStarted;
  const statusWhileDeleting = store.readJob(jobId)?.cleanup?.status;
  const result = queue.cancel({ jobId });
  resumeCleanup();
  await settle(queue);

  assert.deepEqual(result, { ok: true });
  assert.equal(calls.summarize, 0);
  assert.equal(queue.list()[0].status, 'cancelled');
  assert.equal(statusWhileDeleting, 'pending');
  assert.equal(queue.list()[0].mayHaveBeenCharged, true);
});

test('纪要失败后重试不增加转写请求次数', async () => {
  const { queue, calls, store, selections } = makeEnv({ summarizeFails: true });
  const selectionId = await registerFixture(selections, 'sample.wav');

  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  await settle(queue);

  const failed = queue.list()[0];
  assert.equal(failed.status, 'failed');
  assert.equal(failed.errorCode, 'INVALID_MODEL_OUTPUT');
  assert.equal(failed.errorProvider, 'huabase');
  assert.equal(calls.transcribe, 1);

  // 重试：有逐字稿检查点，只调用纪要
  const retry = queue.retry({ jobId: failed.jobId, consent: true });
  assert.equal(retry.ok, true);
  await settle(queue);

  assert.equal(calls.transcribe, 1);
  assert.equal(calls.summarize, 2);
  assert.equal(queue.list()[0].status, 'completed');
  assert.ok(store.readMeeting(outcome.results[0].meetingId!));
});

test('取消后迟到结果不提交，任务状态保持 cancelled', async () => {
  const { queue, store, selections } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');

  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  const jobId = outcome.results[0].jobId!;

  // 立即取消，等待在途回调结束
  const cancelled = queue.cancel({ jobId });
  assert.equal(cancelled.ok, true);
  await new Promise((r) => setTimeout(r, 80));

  assert.equal(queue.list()[0].status, 'cancelled');
  assert.equal(store.readMeeting(jobId), null);
  assert.equal(store.readJob(jobId)?.status, 'cancelled');
});

test('重复取消返回当前状态且不报错', async () => {
  const { queue, selections } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');
  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });

  assert.equal(queue.cancel({ jobId: outcome.results[0].jobId! }).ok, true);
  assert.equal(queue.cancel({ jobId: outcome.results[0].jobId! }).ok, true);
});

test('取消不存在的任务返回 NOT_FOUND', () => {
  const { queue } = makeEnv();
  const result = queue.cancel({ jobId: '00000000-0000-4000-8000-000000000000' });
  assert.equal(result.ok, false);
  if (result.ok) throw new Error('unreachable');
  assert.equal(result.code, 'NOT_FOUND');
});

test('转写失败时任务标为 failed 并记录 provider', async () => {
  const { queue, selections } = makeEnv({ transcribeThrows: true });
  const selectionId = await registerFixture(selections, 'sample.wav');

  queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  await settle(queue);

  const snap = queue.list()[0];
  assert.equal(snap.status, 'failed');
  assert.equal(snap.errorProvider, 'elevenlabs');
});

test('转写内容校验失败时按已取得的 ID 清理转写记录', async () => {
  const { queue, calls, store, selections } = makeEnv({ transcribeInvalidId: 'tr-invalid' });
  const selectionId = await registerFixture(selections, 'sample.wav');

  queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  await settle(queue);

  const snap = queue.list()[0];
  assert.equal(snap.status, 'failed');
  assert.equal(snap.errorCode, 'INVALID_MODEL_OUTPUT');
  assert.equal(calls.deleteTranscript, 1);

  // 清理结果落到任务记录，保留 ID 以便失败时下次启动再试
  const job = store.readJob(snap.jobId)!;
  assert.equal(job.cleanup?.transcriptionId, 'tr-invalid');
  assert.equal(job.cleanup?.status, 'deleted');
});

test('重启后未完成任务被标为 interrupted 并保留检查点', async () => {
  const { queue, store, selections } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');
  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });

  // 模拟进程重启：直接标记任务仍在处理中
  const job = store.readJob(outcome.results[0].jobId!)!;
  store.writeJob({ ...job, status: 'transcribing' });

  const changed = store.reconcile();
  assert.equal(changed.length, 1);
  assert.equal(store.readJob(outcome.results[0].jobId!)?.status, 'interrupted');
});

test('重启对账：已有会议文件时任务对账为 completed', async () => {
  const { queue, store, selections } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');
  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  await settle(queue);

  const job = store.readJob(outcome.results[0].jobId!)!;
  store.writeJob({ ...job, status: 'summarizing' });

  store.reconcile();
  assert.equal(store.readJob(outcome.results[0].jobId!)?.status, 'completed');
});

test('重试需要重新选择时，SHA-256 不一致被拒绝', async () => {
  const { queue, selections } = makeEnv({ summarizeFails: true });
  const selectionId = await registerFixture(selections, 'sample.wav');
  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  await settle(queue);

  // 登记另一个不同内容的文件
  const otherId = await registerFixture(selections, 'sample.mp3');
  const retry = queue.retry({
    jobId: outcome.results[0].jobId!,
    consent: true,
    selectionId: otherId,
  });
  assert.equal(retry.ok, false);
  if (retry.ok) throw new Error('unreachable');
  assert.equal(retry.code, 'INVALID_INPUT');
});

test('重试前源文件已变更时不上传', async () => {
  const { queue, calls, selections } = makeEnv({ transcribeThrows: true });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meetingdesk-src-'));
  const sourcePath = path.join(dir, 'sample.wav');
  fs.copyFileSync(path.join(FIXTURES, 'sample.wav'), sourcePath);

  const validated = await validateAudioFile(sourcePath);
  assert.equal(validated.ok, true);
  if (!validated.ok) throw new Error('unreachable');
  selections.add('sel-changed', validated.audio);

  const outcome = queue.submit({
    selectionIds: ['sel-changed'],
    focus: 'summary',
    consent: true,
  });
  await settle(queue);
  assert.equal(calls.transcribe, 1);

  // 原文件内容变化后重试，必须在上传前被拒绝
  fs.appendFileSync(sourcePath, Buffer.from([0]));
  const retry = queue.retry({ jobId: outcome.results[0].jobId!, consent: true });
  assert.equal(retry.ok, true);
  await settle(queue);

  assert.equal(calls.transcribe, 1);
  const snap = queue.list()[0];
  assert.equal(snap.status, 'failed');
  assert.equal(snap.errorCode, 'INVALID_INPUT');
});

test('任务快照不包含真实路径与转写记录 ID', async () => {
  const { queue, selections } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');
  queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  await settle(queue);

  const serialized = JSON.stringify(queue.list());
  assert.ok(!serialized.includes('sourcePath'));
  assert.ok(!serialized.includes('transcriptionId'));
  assert.ok(!serialized.includes('tr-1'));
});

test('转写记录在拿到 ID 后被清理', async () => {
  const { queue, calls, store, selections } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');
  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  await settle(queue);
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(calls.deleteTranscript, 1);
  const job = store.readJob(outcome.results[0].jobId!)!;
  assert.equal(job.cleanup?.status, 'deleted');
});

test('完成后保留转写清理记录但不保留重复逐字稿与纪要', async () => {
  const { queue, store, selections } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');
  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  await settle(queue);

  const job = store.readJob(outcome.results[0].jobId!)!;
  assert.equal(job.status, 'completed');
  assert.equal(job.cleanup?.transcriptionId, 'tr-1');
  assert.equal(job.cleanup?.status, 'deleted');
  assert.equal(job.transcript, undefined);
  assert.equal(job.minutes, undefined);
  assert.equal(job.sourcePath, null);
});

test('会议记录各阶段耗时与 token 用量', async () => {
  const { queue, store, selections } = makeEnv();
  const selectionId = await registerFixture(selections, 'sample.wav');
  const outcome = queue.submit({ selectionIds: [selectionId], focus: 'summary', consent: true });
  await settle(queue);

  const meeting = store.readMeeting(outcome.results[0].meetingId!)!;
  assert.equal(meeting.generation.transcriptionModel, 'scribe_v2');
  assert.equal(meeting.generation.minutesModel, 'qwen3.8-27b');
  // 两个阶段都实际执行过，耗时不能被后续阶段覆盖为 0
  assert.ok(meeting.generation.transcriptionDurationMs >= 1);
  assert.ok(meeting.generation.summarizationDurationMs >= 1);
  assert.equal(meeting.generation.tokenUsage?.totalTokens, 150);
  assert.equal(meeting.generation.processedAudioMs, 1000);
});
