/**
 * job-store 针对性回归测试。
 *
 * 覆盖 P2.1 门槛：
 * - 写失败保留旧版本
 * - 单条损坏可报告，列表仍返回其他有效记录
 * - 存在会议记录时对账为完成
 *
 * 运行：node --experimental-strip-types --test tests/job-store.test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { JobStore, type JobRecord, type MeetingRecord } from '../src/main/job-store.ts';
import type { Minutes } from '../src/shared/jobs.ts';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';

const MINUTES: Minutes = {
  summary: '测试摘要',
  decisions: [],
  actionItems: [],
  risks: [],
  openQuestions: [],
};

function makeJob(overrides: Partial<JobRecord> = {}): JobRecord {
  return {
    schemaVersion: 1,
    jobId: UUID_A,
    meetingId: UUID_A,
    fileName: 'sample.wav',
    focus: 'summary',
    status: 'queued',
    createdAt: '2026-12-03T00:00:00.000Z',
    updatedAt: '2026-12-03T00:00:00.000Z',
    bytes: 32044,
    durationMs: 1000,
    mime: 'audio/wav',
    sha256: 'a'.repeat(64),
    selectionId: 'sel-1',
    sourcePath: 'C:\\audio\\sample.wav',
    mayHaveBeenCharged: false,
    attemptId: 'attempt-1',
    ...overrides,
  };
}

function tempStore(): { store: JobStore; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meetingdesk-store-'));
  const store = new JobStore(dir);
  store.init();
  return { store, dir };
}

test('写入与读取任务记录', () => {
  const { store } = tempStore();
  store.writeJob(makeJob());
  const read = store.readJob(UUID_A);
  assert.ok(read);
  assert.equal(read.fileName, 'sample.wav');
  assert.equal(read.sha256, 'a'.repeat(64));
});

test('写入失败时保留上一版本', () => {
  const { store, dir } = tempStore();
  store.writeJob(makeJob({ fileName: 'first.wav' }));

  // 让临时文件路径不可写，使写入在替换前失败
  const tmpPath = path.join(dir, 'data-v1', 'jobs', `${UUID_A}.json.tmp`);
  fs.mkdirSync(tmpPath);

  assert.throws(() => store.writeJob(makeJob({ fileName: 'second.wav' })));

  // 正式文件仍是上一次的有效版本
  const read = store.readJob(UUID_A);
  assert.equal(read?.fileName, 'first.wav');
});

test('损坏文件被报告，其他有效记录仍可列出', () => {
  const { store, dir } = tempStore();
  store.writeJob(makeJob());
  store.writeJob(makeJob({ jobId: UUID_B, meetingId: UUID_B }));

  const badPath = path.join(dir, 'data-v1', 'jobs', `${UUID_B}.json`);
  fs.writeFileSync(badPath, '{ not json', 'utf8');

  // 重新扫描，等价于重启后发现损坏记录
  store.init();

  const jobs = store.listJobs();
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].jobId, UUID_A);
  assert.equal(store.corruptions.length, 1);
  assert.equal(store.corruptions[0].kind, 'job');
  assert.equal(store.corruptions[0].id, UUID_B);
});

test('只有版本号的 JSON 不会被当成有效任务或会议', () => {
  const { store, dir } = tempStore();
  for (const folder of ['jobs', 'meetings']) {
    fs.writeFileSync(path.join(dir, 'data-v1', folder, `${UUID_A}.json`), '{"schemaVersion":1}');
  }

  store.init();
  assert.deepEqual(store.listJobs(), []);
  assert.deepEqual(store.listMeetingSummaries().items, []);
  assert.equal(store.listMeetingSummaries().corruptCount, 1);
  assert.equal(store.readMeeting(UUID_A), null);
  assert.equal(store.corruptions.length, 2);

  fs.unlinkSync(path.join(dir, 'data-v1', 'meetings', `${UUID_A}.json`));
  assert.equal(store.listMeetingSummaries().corruptCount, 0);
});

test('未知任务状态或处理重点被当作损坏记录', () => {
  const { store, dir } = tempStore();
  store.writeJob(makeJob());
  const filePath = path.join(dir, 'data-v1', 'jobs', `${UUID_A}.json`);
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;

  fs.writeFileSync(filePath, JSON.stringify({ ...raw, status: 'unknown' }), 'utf8');
  store.init();
  assert.deepEqual(store.listJobs(), []);
  assert.ok(store.corruptions.some((report) => report.kind === 'job' && report.id === UUID_A));

  fs.writeFileSync(filePath, JSON.stringify({ ...raw, focus: 'other' }), 'utf8');
  store.init();
  assert.deepEqual(store.listJobs(), []);
  assert.equal(store.corruptions.length, 1);
});

test('损坏的会议文件保留原样且不被覆盖', () => {
  const { store, dir } = tempStore();
  const badPath = path.join(dir, 'data-v1', 'meetings', `${UUID_A}.json`);
  fs.writeFileSync(badPath, '{ broken', 'utf8');

  // 重新扫描，等价于重启后发现损坏记录
  store.init();
  assert.equal(store.corruptions.length, 1);
  assert.equal(store.corruptions[0].kind, 'meeting');

  store.writeJob(makeJob());

  assert.equal(store.readMeeting(UUID_A), null);
  assert.equal(fs.readFileSync(badPath, 'utf8'), '{ broken');
});

test('重启对账：存在会议文件的任务对账为 completed 并清理检查点', () => {
  const { store } = tempStore();
  store.writeJob(
    makeJob({
      status: 'summarizing',
      transcript: { segments: [{ id: 's0001', startMs: 0, speaker: 'S1', text: '你好' }] },
      minutes: MINUTES,
    })
  );
  store.writeMeeting({
    schemaVersion: 1,
    meetingId: UUID_A,
    jobId: UUID_A,
    title: '测试会议',
    fileName: 'sample.wav',
    mime: 'audio/wav',
    durationMs: 1000,
    createdAt: '2026-12-03T00:00:00.000Z',
    transcript: [],
    minutes: MINUTES,
    generation: {
      transcriptionModel: 'scribe_v2',
      minutesModel: 'qwen3.8-27b',
      transcriptionDurationMs: 10,
      summarizationDurationMs: 20,
      createdAt: '2026-12-03T00:00:00.000Z',
    },
  });

  const changed = store.reconcile();
  assert.equal(changed.length, 1);
  const job = store.readJob(UUID_A);
  assert.equal(job?.status, 'completed');
  assert.equal(job?.transcript, undefined);
  assert.equal(job?.minutes, undefined);
  assert.equal(job?.sourcePath, null);
});

test('重启对账：未结束且无会议文件的任务标为 interrupted', () => {
  const { store } = tempStore();
  store.writeJob(makeJob({ status: 'transcribing' }));

  const changed = store.reconcile();
  assert.equal(changed.length, 1);
  assert.equal(store.readJob(UUID_A)?.status, 'interrupted');

  // interrupted 是等待用户重试的终态，再次启动不应反复改写
  const again = store.reconcile();
  assert.equal(again.length, 0);
});

test('重启对账保留最后有效检查点', () => {
  const { store } = tempStore();
  store.writeJob(
    makeJob({
      status: 'summarizing',
      transcript: { segments: [{ id: 's0001', startMs: 0, speaker: 'S1', text: '你好' }] },
    })
  );

  store.reconcile();
  const job = store.readJob(UUID_A);
  assert.equal(job?.status, 'interrupted');
  assert.equal(job?.transcript?.segments.length, 1);
});

test('已结束任务不被对账改写', () => {
  const { store } = tempStore();
  store.writeJob(makeJob({ status: 'failed' }));
  const changed = store.reconcile();
  assert.equal(changed.length, 0);
  assert.equal(store.readJob(UUID_A)?.status, 'failed');
});

test('非法内部 ID 不被接受', () => {
  const { store } = tempStore();
  assert.equal(store.readJob('../../escape'), null);
  assert.equal(store.readMeeting('../secrets'), null);
  assert.throws(() => store.writeJob(makeJob({ jobId: '../escape' })));
});

function makeMeeting(overrides: Partial<MeetingRecord> = {}): MeetingRecord {
  return {
    schemaVersion: 1,
    meetingId: UUID_A,
    jobId: UUID_A,
    title: '测试会议',
    fileName: 'sample.wav',
    mime: 'audio/wav',
    durationMs: 1000,
    createdAt: '2026-12-03T00:00:00.000Z',
    transcript: [],
    minutes: {
      summary: '摘要',
      decisions: [],
      actionItems: [
        { text: '行动一', evidenceSegmentIds: ['s0001'], assignee: null, dueText: null },
        { text: '行动二', evidenceSegmentIds: ['s0002'], assignee: '张三', dueText: null },
      ],
      risks: [],
      openQuestions: [],
    },
    generation: {
      transcriptionModel: 'scribe_v2',
      minutesModel: 'qwen3.8-27b',
      transcriptionDurationMs: 1,
      summarizationDurationMs: 1,
      createdAt: '2026-12-03T00:00:00.000Z',
    },
    ...overrides,
  };
}

test('行动项勾选去重升序持久化，可再次取消', () => {
  const { store } = tempStore();
  store.writeMeeting(makeMeeting({ completedActionIndices: [1, 1, 0] }));

  store.setActionItemDone(UUID_A, 1, false);
  assert.deepEqual(store.readMeeting(UUID_A)?.completedActionIndices, [0]);

  store.setActionItemDone(UUID_A, 1, true);
  store.setActionItemDone(UUID_A, 0, true);
  assert.deepEqual(store.readMeeting(UUID_A)?.completedActionIndices, [0, 1]);
});

test('行动项下标越界或会议不存在被拒绝', () => {
  const { store } = tempStore();
  store.writeMeeting(makeMeeting());
  assert.throws(() => store.setActionItemDone(UUID_A, 2, true));
  assert.throws(() => store.setActionItemDone(UUID_A, -1, true));
  assert.equal(store.setActionItemDone(UUID_B, 0, true), null);
});

test('完成后的任务不再保留逐字稿、纪要与源路径', () => {
  const { store } = tempStore();
  store.writeJob(
    makeJob({
      status: 'summarizing',
      transcript: { segments: [{ id: 's0001', startMs: 0, speaker: null, text: '你好' }] },
      minutes: MINUTES,
    })
  );
  store.writeMeeting(makeMeeting());
  store.reconcile();

  const job = store.readJob(UUID_A);
  assert.equal(job?.status, 'completed');
  assert.equal(job?.transcript, undefined);
  assert.equal(job?.minutes, undefined);
  assert.equal(job?.sourcePath, null);
});

test('会议摘要按创建时间倒序', () => {
  const { store } = tempStore();
  const base = {
    schemaVersion: 1 as const,
    fileName: 'a.wav',
    mime: 'audio/wav',
    durationMs: 1000,
    transcript: [],
    minutes: MINUTES,
    generation: {
      transcriptionModel: 'scribe_v2',
      minutesModel: 'qwen3.8-27b',
      transcriptionDurationMs: 1,
      summarizationDurationMs: 1,
      createdAt: '2026-12-03T00:00:00.000Z',
    },
  };
  store.writeMeeting({ ...base, meetingId: UUID_A, jobId: UUID_A, title: '早', createdAt: '2026-12-01T00:00:00.000Z' });
  store.writeMeeting({ ...base, meetingId: UUID_B, jobId: UUID_B, title: '晚', createdAt: '2026-12-02T00:00:00.000Z' });

  const list = store.listMeetingSummaries();
  assert.deepEqual(list.items.map((m) => m.title), ['晚', '早']);
  assert.equal(list.corruptCount, 0);
});
