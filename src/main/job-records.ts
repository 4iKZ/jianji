/**
 * 任务与会议的内部记录类型。
 *
 * 仅存在于主进程，不通过 IPC 暴露。公开 DTO 见 shared/jobs.ts。
 */
import type {
  ErrorCode,
  FocusMode,
  JobStatus,
  Minutes,
  Provider,
  TranscriptSegment,
} from '../shared/jobs.ts';

/** 存储格式版本。 */
export const SCHEMA_VERSION = 1 as const;

/** 转写阶段检查点。 */
export interface TranscriptCheckpoint {
  segments: TranscriptSegment[];
  /** ElevenLabs 转写记录 ID，仅主进程持有 */
  transcriptionId?: string;
  /** 已处理音频时长（毫秒） */
  processedAudioMs?: number;
  /** 脱敏请求信息 */
  requestMeta?: Record<string, string | number>;
}

/** 云端文件清理状态。没有发起转写的任务不填写该字段。 */
export interface CleanupRecord {
  status: 'pending' | 'deleted' | 'unknown';
  transcriptionId?: string;
  /** 凭据不可逆指纹，用于确认下次使用的是同一把密钥 */
  keyFingerprint?: string;
  /** 已尝试次数 */
  attempts: number;
}

/** 各阶段耗时（毫秒）与云端用量。 */
export interface JobTimings {
  /** 转写阶段实际耗时 */
  transcriptionMs?: number;
  /** 纪要阶段实际耗时 */
  summarizationMs?: number;
  /** 华贝返回的 token 用量 */
  tokenUsage?: { promptTokens: number; completionTokens: number; totalTokens: number };
}

/** 任务内部记录。 */
export interface JobRecord {
  schemaVersion: typeof SCHEMA_VERSION;
  jobId: string;
  /** meetingId 恒等于 jobId */
  meetingId: string;
  fileName: string;
  focus: FocusMode;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
  bytes: number;
  durationMs: number;
  mime: string;
  /** 已验证文件的 SHA-256，用于重试时校验源文件是否变更 */
  sha256: string;
  /** 文件选择 ID。重复提交同一选择时复用同一任务 */
  selectionId: string;
  /** 源文件真实路径，仅主进程持有 */
  sourcePath: string | null;
  transcript?: TranscriptCheckpoint;
  minutes?: Minutes;
  errorCode?: ErrorCode;
  errorProvider?: Provider;
  /** 云端可能已受理计费但结果未知 */
  mayHaveBeenCharged: boolean;
  cleanup?: CleanupRecord;
  /** 尝试标识。取消或重试后变化，用于丢弃迟到的回调结果 */
  attemptId: string;
  timings?: JobTimings;
}

/** 会议内部记录。 */
export interface MeetingRecord {
  schemaVersion: typeof SCHEMA_VERSION;
  meetingId: string;
  jobId: string;
  title: string;
  fileName: string;
  mime: string;
  durationMs: number | null;
  createdAt: string;
  transcript: TranscriptSegment[];
  minutes: Minutes;
  generation: {
    transcriptionModel: string;
    minutesModel: string;
    /** 转写阶段实际耗时（毫秒） */
    transcriptionDurationMs: number;
    /** 纪要阶段实际耗时（毫秒） */
    summarizationDurationMs: number;
    createdAt: string;
    /** 华贝返回的 token 用量 */
    tokenUsage?: { promptTokens: number; completionTokens: number; totalTokens: number };
    /** ElevenLabs 已处理的音频时长（毫秒） */
    processedAudioMs?: number;
  };
}

/** 存储层报告的损坏记录。 */
export interface CorruptionReport {
  kind: 'job' | 'meeting';
  /** 内部 ID（不含路径） */
  id: string;
  reason: string;
}
