/**
 * IPC 参数校验。
 *
 * 抽成纯函数以便针对性回归测试：所有新 handler 复用 P1 的发送方校验后，
 * 再校验参数类型、取值范围和 ID 格式。
 */
import type {
  CancelJobRequest,
  ErrorCode,
  FocusMode,
  MeetingIdRequest,
  RetryJobRequest,
  SubmitJobsRequest,
} from '../shared/jobs.ts';
import { MAX_BATCH_FILES } from './audio.ts';

/** 合法的关注重点。 */
export const FOCUS_MODES: FocusMode[] = ['summary', 'architecture', 'todos'];

/** 合法 UUID。 */
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** 判断是否为合法内部 ID。 */
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/**
 * 校验提交任务的请求。
 *
 * focus 只接受 summary / architecture / todos，consent 必须为 true，
 * 选择项数量不超过一批上限。
 */
export function parseSubmitRequest(
  raw: unknown
): { ok: true; request: SubmitJobsRequest } | { ok: false; code: ErrorCode } {
  if (typeof raw !== 'object' || raw === null) return { ok: false, code: 'INVALID_INPUT' };
  const body = raw as Partial<SubmitJobsRequest>;
  if (!Array.isArray(body.selectionIds) || body.selectionIds.length === 0) {
    return { ok: false, code: 'INVALID_INPUT' };
  }
  if (body.selectionIds.length > MAX_BATCH_FILES) {
    return { ok: false, code: 'FILE_LIMIT_EXCEEDED' };
  }
  if (!body.selectionIds.every((id) => typeof id === 'string' && id.length > 0)) {
    return { ok: false, code: 'INVALID_INPUT' };
  }
  if (!FOCUS_MODES.includes(body.focus as FocusMode)) {
    return { ok: false, code: 'INVALID_INPUT' };
  }
  if (body.consent !== true) {
    return { ok: false, code: 'INVALID_INPUT' };
  }
  return {
    ok: true,
    request: {
      selectionIds: body.selectionIds as string[],
      focus: body.focus as FocusMode,
      consent: true,
    },
  };
}

/** 校验取消任务的请求。 */
export function parseCancelRequest(
  raw: unknown
): { ok: true; request: CancelJobRequest } | { ok: false; code: ErrorCode } {
  if (typeof raw !== 'object' || raw === null) return { ok: false, code: 'INVALID_INPUT' };
  const body = raw as Partial<CancelJobRequest>;
  if (!isUuid(body.jobId)) return { ok: false, code: 'INVALID_INPUT' };
  return { ok: true, request: { jobId: body.jobId } };
}

/**
 * 校验重试任务的请求。
 *
 * consent 必须为 true，确认云处理及可能重复计费。
 */
export function parseRetryRequest(
  raw: unknown
): { ok: true; request: RetryJobRequest } | { ok: false; code: ErrorCode } {
  if (typeof raw !== 'object' || raw === null) return { ok: false, code: 'INVALID_INPUT' };
  const body = raw as Partial<RetryJobRequest>;
  if (!isUuid(body.jobId)) return { ok: false, code: 'INVALID_INPUT' };
  if (body.consent !== true) return { ok: false, code: 'INVALID_INPUT' };
  if (body.selectionId !== undefined) {
    if (typeof body.selectionId !== 'string' || body.selectionId.length === 0) {
      return { ok: false, code: 'INVALID_INPUT' };
    }
  }
  return {
    ok: true,
    request: {
      jobId: body.jobId,
      consent: true,
      ...(body.selectionId ? { selectionId: body.selectionId } : {}),
    },
  };
}

/** 校验会议 ID 请求。 */
export function parseMeetingIdRequest(
  raw: unknown
): { ok: true; request: MeetingIdRequest } | { ok: false; code: ErrorCode } {
  if (typeof raw !== 'object' || raw === null) return { ok: false, code: 'INVALID_INPUT' };
  const body = raw as Partial<MeetingIdRequest>;
  if (!isUuid(body.meetingId)) return { ok: false, code: 'INVALID_INPUT' };
  return { ok: true, request: { meetingId: body.meetingId } };
}
