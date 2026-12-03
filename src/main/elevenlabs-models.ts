/**
 * ElevenLabs 模型列表查询。
 *
 * 只确认模型列表可读或报告权限受限，不视为音频转写已验证。
 */
import { classifyNetworkError, classifyProviderError, isAbortError } from './cloud-error.ts';
import type { ErrorCode } from '../shared/jobs.ts';

/** 模型列表接口地址。 */
export const ELEVENLABS_MODELS_URL = 'https://api.elevenlabs.io/v1/models';

/** 模型列表查询超时（毫秒）。 */
export const MODELS_TIMEOUT_MS = 10_000;

/** 可注入的 fetch，便于测试替身。 */
export type FetchLike = (
  input: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
    signal?: AbortSignal;
    redirect?: 'error';
  }
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

/** 模型列表查询结果。 */
export type ModelsResult =
  | { status: 'ok'; modelIds: string[] }
  | { status: 'permission_denied' }
  | { status: 'error'; code: ErrorCode };

/**
 * 查询模型列表。
 */
export async function listModels(
  apiKey: string,
  options: { fetchImpl?: FetchLike; signal?: AbortSignal } = {}
): Promise<ModelsResult> {
  const doFetch = options.fetchImpl ?? (fetch as unknown as FetchLike);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MODELS_TIMEOUT_MS);
  const onExternalAbort = (): void => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort);

  try {
    const response = await doFetch(ELEVENLABS_MODELS_URL, {
      method: 'GET',
      headers: { 'xi-api-key': apiKey },
      signal: controller.signal,
      redirect: 'error',
    });
    if (response.status === 401 || response.status === 403) {
      return { status: 'permission_denied' };
    }
    if (!response.ok) {
      return { status: 'error', code: classifyProviderError('elevenlabs', response.status, null) };
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return { status: 'error', code: 'SERVICE_ERROR' };
    }
    if (!Array.isArray(body)) {
      return { status: 'error', code: 'SERVICE_ERROR' };
    }
    const modelIds = body
      .map((item) => (item as { model_id?: unknown })?.model_id)
      .filter((id): id is string => typeof id === 'string');
    return { status: 'ok', modelIds };
  } catch (err) {
    if (isAbortError(err)) return { status: 'error', code: 'TIMEOUT' };
    return { status: 'error', code: classifyNetworkError(err) };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}
