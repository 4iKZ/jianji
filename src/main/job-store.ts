/**
 * 任务与会议的本地存储。
 *
 * 目录结构（Electron 用户数据目录下的 data-v1/）：
 *   jobs/<jobId>.json      一个任务一个文件
 *   meetings/<meetingId>.json  一个会议一个文件
 *
 * 不维护独立索引或数据库，列表从有效会议文件读取。
 * 写入采用同目录临时文件 + 替换，失败时保留上一版本。
 * 损坏文件保持原样并显式报告，绝不覆盖损坏记录或默默当成空历史。
 */
import fs from 'node:fs';
import path from 'node:path';
import { FOCUS_MODES, JOB_STATUSES } from '../shared/jobs.ts';
import type {
  FocusMode,
  JobStatus,
  MeetingListData,
  MeetingSummary,
} from '../shared/jobs.ts';
import {
  normalizeCompletedActionIndices,
  SCHEMA_VERSION,
  stripCompletedJob,
  type CorruptionReport,
  type JobRecord,
  type MeetingRecord,
} from './job-records.ts';

export { SCHEMA_VERSION };
export type {
  CleanupRecord,
  CorruptionReport,
  JobRecord,
  JobTimings,
  MeetingRecord,
  TranscriptCheckpoint,
} from './job-records.ts';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** 逐字稿片段的读取校验。 */
function isValidTranscriptSegment(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const segment = value as Record<string, unknown>;
  return (
    typeof segment.id === 'string' &&
    segment.id.length > 0 &&
    (segment.startMs === null ||
      (typeof segment.startMs === 'number' &&
        Number.isInteger(segment.startMs) &&
        segment.startMs >= 0)) &&
    (segment.speaker === null || typeof segment.speaker === 'string') &&
    typeof segment.text === 'string'
  );
}

/** 带出处条目的读取校验；行动项额外校验负责人与截止时间。 */
function isValidEvidenceItem(value: unknown, isActionItem: boolean): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  if (typeof item.text !== 'string') return false;
  if (
    !Array.isArray(item.evidenceSegmentIds) ||
    item.evidenceSegmentIds.length === 0 ||
    !item.evidenceSegmentIds.every((id) => typeof id === 'string' && id.length > 0)
  ) {
    return false;
  }
  if (!isActionItem) return true;
  return (
    (item.assignee === null || typeof item.assignee === 'string') &&
    (item.dueText === null || typeof item.dueText === 'string')
  );
}

/** 只接受 UUID 形式的内部 ID，避免路径穿越。 */
export function isValidInternalId(id: string): boolean {
  return UUID_RE.test(id);
}

export class JobStore {
  private readonly root: string;
  private readonly jobsDir: string;
  private readonly meetingsDir: string;
  /** 启动时发现的损坏记录 */
  readonly corruptions: CorruptionReport[] = [];
  /** 已报告过的损坏文件，避免重复计入 */
  private readonly reported = new Set<string>();

  constructor(rootDir: string) {
    this.root = path.join(rootDir, 'data-v1');
    this.jobsDir = path.join(this.root, 'jobs');
    this.meetingsDir = path.join(this.root, 'meetings');
  }

  /** 创建目录并扫描损坏文件。启动只读取正式文件。 */
  init(): void {
    fs.mkdirSync(this.jobsDir, { recursive: true });
    fs.mkdirSync(this.meetingsDir, { recursive: true });
    this.corruptions.length = 0;
    this.reported.clear();
    this.scanDir(this.jobsDir, 'job');
    this.scanDir(this.meetingsDir, 'meeting');
  }

  /** 记录一条损坏报告。同一文件只计入一次。 */
  private report(kind: 'job' | 'meeting', id: string, reason: string): void {
    const key = `${kind}:${id}`;
    if (this.reported.has(key)) return;
    this.reported.add(key);
    this.corruptions.push({ kind, id, reason });
  }

  private scanDir(dir: string, kind: 'job' | 'meeting'): void {
    let names: string[];
    try {
      names = fs.readdirSync(dir);
    } catch {
      return;
    }
    for (const name of names) {
      if (!name.endsWith('.json')) continue;
      const id = name.slice(0, -'.json'.length);
      if (!isValidInternalId(id)) {
        this.report(kind, id, '文件名不是合法内部 ID');
        continue;
      }
      try {
        this.readJsonFile(path.join(dir, name), kind, id);
      } catch (err) {
        this.report(kind, id, err instanceof Error ? err.message : '无法解析');
      }
    }
  }

  private readJsonFile(filePath: string, kind: CorruptionReport['kind'], id: string): unknown {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      parsed.schemaVersion !== SCHEMA_VERSION
    ) {
      throw new Error('schemaVersion 不受支持');
    }
    if (parsed.meetingId !== id || parsed.jobId !== id ||
        typeof parsed.createdAt !== 'string' || typeof parsed.fileName !== 'string') {
      throw new Error('记录 ID 或公共字段无效');
    }
    if (kind === 'job') {
      if (
        typeof parsed.attemptId !== 'string' ||
        typeof parsed.selectionId !== 'string' ||
        !JOB_STATUSES.includes(parsed.status as JobStatus) ||
        !FOCUS_MODES.includes(parsed.focus as FocusMode)
      ) {
        throw new Error('任务字段无效');
      }
    } else {
      const minutes = parsed.minutes as Partial<MeetingRecord['minutes']> | null | undefined;
      if (typeof parsed.title !== 'string' || !Array.isArray(parsed.transcript) ||
          !parsed.generation || typeof minutes?.summary !== 'string' ||
          !Array.isArray(minutes.decisions) || !Array.isArray(minutes.actionItems) ||
          !Array.isArray(minutes.risks) || !Array.isArray(minutes.openQuestions)) {
        throw new Error('会议字段无效');
      }
      if ((minutes.summary as string).trim().length === 0) {
        throw new Error('会议摘要为空');
      }
      if (!parsed.transcript.every(isValidTranscriptSegment)) {
        throw new Error('逐字稿片段无效');
      }
      if (
        !minutes.decisions.every((item) => isValidEvidenceItem(item, false)) ||
        !minutes.risks.every((item) => isValidEvidenceItem(item, false)) ||
        !minutes.openQuestions.every((item) => isValidEvidenceItem(item, false)) ||
        !minutes.actionItems.every((item) => isValidEvidenceItem(item, true))
      ) {
        throw new Error('纪要条目无效');
      }
      if (parsed.completedActionIndices !== undefined) {
        const indices = parsed.completedActionIndices;
        if (!Array.isArray(indices) || !indices.every((index) => Number.isInteger(index) && index >= 0)) {
          throw new Error('行动项勾选字段无效');
        }
      }
    }
    return parsed;
  }

  /** 原子写入：同目录临时文件写完后替换目标文件。 */
  private writeJsonFile(filePath: string, data: unknown): void {
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  }

  private jobPath(jobId: string): string {
    if (!isValidInternalId(jobId)) throw new Error('非法 jobId');
    return path.join(this.jobsDir, `${jobId}.json`);
  }

  private meetingPath(meetingId: string): string {
    if (!isValidInternalId(meetingId)) throw new Error('非法 meetingId');
    return path.join(this.meetingsDir, `${meetingId}.json`);
  }

  /** 写入任务记录。 */
  writeJob(job: JobRecord): void {
    this.writeJsonFile(this.jobPath(job.jobId), job);
  }

  /** 读取任务记录。文件缺失或损坏时返回 null。 */
  readJob(jobId: string): JobRecord | null {
    if (!isValidInternalId(jobId)) return null;
    const filePath = this.jobPath(jobId);
    if (!fs.existsSync(filePath)) return null;
    try {
      return this.readJsonFile(filePath, 'job', jobId) as JobRecord;
    } catch {
      return null;
    }
  }

  /** 删除任务记录（用户删除会议时同步清理任务草稿）。 */
  deleteJob(jobId: string): void {
    if (!isValidInternalId(jobId)) return;
    const filePath = this.jobPath(jobId);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  /** 读取全部任务记录，损坏文件被跳过并记录在 corruptions。 */
  listJobs(): JobRecord[] {
    return this.listRecords<JobRecord>(this.jobsDir, 'job');
  }

  /** 读取全部会议记录，损坏文件被跳过并记录在 corruptions。 */
  listMeetings(onCorrupt?: () => void): MeetingRecord[] {
    return this.listRecords<MeetingRecord>(this.meetingsDir, 'meeting', onCorrupt);
  }

  private listRecords<T>(dir: string, kind: 'job' | 'meeting', onCorrupt?: () => void): T[] {
    const names = fs.readdirSync(dir);
    const out: T[] = [];
    for (const name of names) {
      if (!name.endsWith('.json')) continue;
      const id = name.slice(0, -'.json'.length);
      const filePath = path.join(dir, name);
      try {
        if (!isValidInternalId(id)) throw new Error('文件名不是合法内部 ID');
        out.push(this.readJsonFile(filePath, kind, id) as T);
      } catch (err) {
        this.report(kind, id, err instanceof Error ? err.message : '无法解析');
        onCorrupt?.();
      }
    }
    return out;
  }

  /** 写入会议文件。 */
  writeMeeting(meeting: MeetingRecord): void {
    const filePath = this.meetingPath(meeting.meetingId);
    if (fs.existsSync(filePath)) this.readJsonFile(filePath, 'meeting', meeting.meetingId);
    this.writeJsonFile(filePath, meeting);
  }

  /** 读取会议文件。 */
  readMeeting(meetingId: string): MeetingRecord | null {
    if (!isValidInternalId(meetingId)) return null;
    const filePath = this.meetingPath(meetingId);
    if (!fs.existsSync(filePath)) return null;
    try {
      return this.readJsonFile(filePath, 'meeting', meetingId) as MeetingRecord;
    } catch {
      return null;
    }
  }

  /** 删除会议文件。 */
  deleteMeeting(meetingId: string): void {
    if (!isValidInternalId(meetingId)) return;
    const filePath = this.meetingPath(meetingId);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  /** 会议摘要列表，按创建时间倒序。同时返回当前扫描到的损坏会议数量。 */
  listMeetingSummaries(): MeetingListData {
    let corruptCount = 0;
    const meetings = this.listMeetings(() => { corruptCount += 1; });
    const items: MeetingSummary[] = meetings
      .map((m) => ({
        meetingId: m.meetingId,
        title: m.title,
        fileName: m.fileName,
        createdAt: m.createdAt,
        durationMs: m.durationMs,
        headline: m.minutes.summary.slice(0, 80),
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { items, corruptCount };
  }

  /**
   * 勾选或取消勾选一个行动项。
   *
   * 以 minutes.actionItems 的下标为准，去重升序后原子写回。
   * 会议不存在返回 null；下标越界抛出异常。
   */
  setActionItemDone(meetingId: string, actionIndex: number, done: boolean): MeetingRecord | null {
    const meeting = this.readMeeting(meetingId);
    if (!meeting) return null;
    const count = meeting.minutes.actionItems.length;
    if (!Number.isInteger(actionIndex) || actionIndex < 0 || actionIndex >= count) {
      throw new Error('行动项下标越界');
    }
    const completed = new Set(normalizeCompletedActionIndices(meeting.completedActionIndices, count));
    if (done) completed.add(actionIndex);
    else completed.delete(actionIndex);
    const next: MeetingRecord = {
      ...meeting,
      completedActionIndices: [...completed].sort((a, b) => a - b),
    };
    this.writeMeeting(next);
    return next;
  }

  /**
   * 重启对账。
   *
   * 有同 ID 的有效会议文件则对账为 completed；其他未结束的任务标为 interrupted
   * 并保留最后有效检查点。返回被修正的任务。
   */
  reconcile(): JobRecord[] {
    const changed: JobRecord[] = [];
    for (const job of this.listJobs()) {
      const hasMeeting = this.readMeeting(job.meetingId) !== null;
      if (hasMeeting) {
        // 对账为完成，并清理任务中重复的逐字稿、纪要与原文件路径
        if (job.status !== 'completed' || hasReusableCheckpoint(job)) {
          const fixed = stripCompletedJob(job);
          this.writeJob(fixed);
          changed.push(fixed);
        }
        continue;
      }
      if (
        job.status !== 'completed' &&
        job.status !== 'failed' &&
        job.status !== 'cancelled' &&
        job.status !== 'interrupted'
      ) {
        const fixed: JobRecord = {
          ...job,
          status: 'interrupted',
          updatedAt: new Date().toISOString(),
        };
        this.writeJob(fixed);
        changed.push(fixed);
      }
    }
    return changed;
  }
}

/** 已完成任务是否仍保留仅用于重试的检查点数据。 */
function hasReusableCheckpoint(job: JobRecord): boolean {
  return Boolean(job.transcript || job.minutes || job.timings || job.sourcePath);
}
