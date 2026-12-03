/**
 * P2 任务与会议的进程间契约。
 *
 * 主进程（生产）与渲染进程（通过 preload 消费）共用这些 DTO。
 * 所有字段必须可 JSON 序列化；字节数与时间戳为整数，日期用 UTC ISO 8601。
 */

/** 云服务提供方。真实路径、密钥与供应商转写记录 ID 不出现在这些 DTO 中。 */
export type Provider = 'elevenlabs' | 'huabase';

/** 纪要关注重点，由用户在提交时选择。 */
export type FocusMode = 'summary' | 'architecture' | 'todos';

/** 全部合法关注重点，供主进程读取与参数校验。 */
export const FOCUS_MODES: readonly FocusMode[] = ['summary', 'architecture', 'todos'];

/** 固定错误分类。IPC 只透出分类码，不透出云端原始错误体。 */
export type ErrorCode =
  | 'INVALID_INPUT'
  | 'UNSUPPORTED_AUDIO'
  | 'FILE_LIMIT_EXCEEDED'
  | 'SOURCE_UNAVAILABLE'
  | 'MISSING_KEY'
  | 'INVALID_KEY'
  | 'REGION_RESTRICTED'
  | 'QUOTA_EXHAUSTED'
  | 'RATE_LIMITED'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'NO_SPEECH'
  | 'INVALID_MODEL_OUTPUT'
  | 'STORAGE_ERROR'
  | 'NOT_FOUND'
  | 'TOO_LATE'
  | 'SERVICE_ERROR'
  /** IPC 权限拒绝（发送窗口 / frame / 页面来源不匹配）。 */
  | 'UNAUTHORIZED';

/** 任务状态机。 */
export type JobStatus =
  | 'queued'
  | 'transcribing'
  | 'summarizing'
  | 'saving'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'interrupted';

/** 全部合法任务状态，供主进程读取校验。 */
export const JOB_STATUSES: readonly JobStatus[] = [
  'queued',
  'transcribing',
  'summarizing',
  'saving',
  'completed',
  'failed',
  'cancelled',
  'interrupted',
];

/** 逐字稿片段。 */
export type TranscriptSegment = {
  /** 主进程按顺序分配 s0001、s0002…… */
  id: string;
  /** 起始毫秒；时间缺失时为 null */
  startMs: number | null;
  /** 匿名说话人标签 S1、S2……；缺失时为 null */
  speaker: string | null;
  text: string;
};

/** 带逐字稿片段出处的条目。 */
export type EvidenceItem = {
  text: string;
  evidenceSegmentIds: string[];
};

/** 行动项。录音中未确认的负责人与截止时间为 null。 */
export type ActionItem = EvidenceItem & {
  assignee: string | null;
  dueText: string | null;
};

/** 结构化纪要。 */
export type Minutes = {
  summary: string;
  decisions: EvidenceItem[];
  actionItems: ActionItem[];
  risks: EvidenceItem[];
  openQuestions: EvidenceItem[];
};

/** IPC 统一返回信封。 */
export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ErrorCode; provider?: Provider };

/** 供渲染进程查看的任务快照。隐去真实路径、供应商转写记录 ID 与内部检查点。 */
export type JobSnapshot = {
  jobId: string;
  meetingId: string;
  fileName: string;
  focus: FocusMode;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
  /** 云端可能已受理并计费但结果未知 */
  mayHaveBeenCharged: boolean;
  errorCode?: ErrorCode;
  /** 本地错误留空 */
  errorProvider?: Provider;
};

/** 会议列表项。 */
export type MeetingSummary = {
  meetingId: string;
  title: string;
  fileName: string;
  createdAt: string;
  durationMs: number | null;
  /** 摘要首句，便于列表直接展示 */
  headline: string;
};

/** 会议详情。 */
export type MeetingDetail = MeetingSummary & {
  transcript: TranscriptSegment[];
  minutes: Minutes;
  /** 已完成的行动项下标（按 minutes.actionItems 顺序规范化） */
  completedActionIndices: number[];
  /** 生成元数据：模型 ID 与各阶段耗时 */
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
};

/** 文件选择结果中的一项：成功给出选中 ID，或被拒绝并给出原因。 */
export type SelectionItem =
  | {
      selectionId: string;
      fileName: string;
      bytes: number;
      durationMs: number;
      mime: string;
    }
  | { fileName: string; code: ErrorCode };

/** 一批文件的选择结果。整个批次超限时 items 为空并给出 batchError。 */
export type SelectFilesResult = {
  items: SelectionItem[];
  batchError?: ErrorCode;
};

/** 会议列表数据：有效摘要与无法读取的本地纪要数量。 */
export type MeetingListData = {
  items: MeetingSummary[];
  corruptCount: number;
};

/** 行动项勾选请求。 */
export type ActionItemDoneRequest = {
  meetingId: string;
  actionIndex: number;
  done: boolean;
};

/** Markdown 导出请求。目标路径由主进程通过原生另存为选择。 */
export type ExportMarkdownRequest = {
  meetingId: string;
  includeTranscript: boolean;
};

/** Markdown 导出结果。取消不产生任何写入。 */
export type ExportMarkdownResult = {
  status: 'saved' | 'cancelled';
};

/** 提交任务的请求。 */
export type SubmitJobsRequest = {
  selectionIds: string[];
  focus: FocusMode;
  /** 必须为 true，确认录音与逐字稿分别发往两家服务 */
  consent: boolean;
};

/** 单个任务的提交结果。 */
export type SubmitJobResult = {
  selectionId: string;
  fileName: string;
  jobId?: string;
  meetingId?: string;
  code?: ErrorCode;
  /** 供应商相关错误时标明是哪一家 */
  provider?: Provider;
};

/** 重试请求。 */
export type RetryJobRequest = {
  jobId: string;
  /** 必须为 true，用户重新确认云处理及可能重复计费 */
  consent: boolean;
  /** 需要重选源文件时传入 */
  selectionId?: string;
};

/** 会议 ID 请求参数。 */
export type MeetingIdRequest = {
  meetingId: string;
};

/** 取消任务请求。 */
export type CancelJobRequest = {
  jobId: string;
};

/** 生成元数据在 IPC 中公开的部分。 */
export type GenerationMeta = MeetingDetail['generation'];
