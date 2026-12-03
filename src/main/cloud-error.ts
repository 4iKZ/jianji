/**
 * 云端错误的本地分类映射。
 *
 * 日志与界面不直接透出云端原始错误体，只使用固定错误码。
 * 证据不足时返回 SERVICE_ERROR。
 */
import type { ErrorCode, Provider } from '../shared/jobs.ts';

/** 供应商返回的错误体中可能被利用的字段。只读取，不向界面透出。 */
interface ProviderErrorBody {
  detail?: unknown;
  error?: unknown;
  message?: unknown;
  code?: unknown;
  status?: unknown;
}

/** 从云端错误体中提取可读文本，仅用于本地分类。 */
function readText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(readText).join(' ');
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return readText(obj.message ?? obj.detail ?? obj.error ?? obj.code ?? '');
  }
  return '';
}

/** 把供应商错误体归类到固定错误码。 */
export function classifyProviderError(
  provider: Provider,
  status: number,
  body: unknown
): ErrorCode {
  const text = readText(body).toLowerCase();

  if (status === 401 || status === 403) {
    if (text.includes('region') || text.includes('country') || text.includes('location')) {
      return 'REGION_RESTRICTED';
    }
    return 'INVALID_KEY';
  }
  if (status === 402) return 'QUOTA_EXHAUSTED';
  if (status === 413) return 'FILE_LIMIT_EXCEEDED';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 422) {
    if (text.includes('quota') || text.includes('credit')) return 'QUOTA_EXHAUSTED';
    return 'INVALID_INPUT';
  }
  if (status === 404) {
    // 十一labs 删除转写记录时 404 表示已不存在
    return provider === 'elevenlabs' ? 'NOT_FOUND' : 'INVALID_INPUT';
  }
  if (status >= 500) return 'SERVICE_ERROR';
  if (status >= 400) {
    if (text.includes('quota') || text.includes('credit') || text.includes('balance')) {
      return 'QUOTA_EXHAUSTED';
    }
    return 'INVALID_INPUT';
  }
  return 'SERVICE_ERROR';
}

/** 网络层失败（DNS、连接中断等）。 */
export function classifyNetworkError(err: unknown): ErrorCode {
  const message = err instanceof Error ? err.message.toLowerCase() : '';
  const cause = (err as { cause?: { code?: string } } | null)?.cause?.code ?? '';
  const code = `${message} ${cause}`.toLowerCase();
  if (code.includes('abort')) return 'TIMEOUT';
  if (
    code.includes('enotfound') ||
    code.includes('econnrefused') ||
    code.includes('econnreset') ||
    code.includes('ehostunreach') ||
    code.includes('enetunreach') ||
    code.includes('eai_again')
  ) {
    return 'NETWORK';
  }
  return 'NETWORK';
}

/** 超时与主动取消的区分。 */
export function isAbortError(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name;
  return name === 'AbortError' || name === 'TimeoutError';
}
