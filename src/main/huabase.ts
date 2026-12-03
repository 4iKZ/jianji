/**
 * 华贝纪要生成适配。
 *
 * 使用主进程原生 fetch，无需供应商 SDK。
 * 固定模型与严格 JSON Schema，禁用重定向。
 * 纪要内容只按录音证据输出，模型推断的人名与承诺不写入。
 */
import { classifyNetworkError, classifyProviderError, isAbortError } from './cloud-error.ts';
import {
  buildSystemPrompt,
  buildUserMessage,
  MINUTES_SCHEMA,
  validateMinutes,
} from './minutes-schema.ts';
import type {
  ErrorCode,
  FocusMode,
  Minutes,
  TranscriptSegment,
} from '../shared/jobs.ts';

/** 纪要接口地址，固定不可配置。 */
export const HUABASE_URL = 'https://llm.huabase.net/v1/chat/completions';

/** 模型列表接口地址。 */
export const HUABASE_MODELS_URL = 'https://llm.huabase.net/v1/models';

/** 固定的纪要模型。 */
export const HUABASE_MODEL_ID = 'qwen3.8-27b';

/** 请求超时（毫秒）。 */
export const SUMMARY_TIMEOUT_MS = 120_000;

/** 模型列表查询超时（毫秒）。 */
export const MODELS_TIMEOUT_MS = 10_000;

/** 纪要生成结果。 */
export interface SummaryResult {
  minutes: Minutes;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number } | null;
}

/** 纪要生成失败。 */
export class SummaryError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'SummaryError';
    this.code = code;
  }
}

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

/** 从响应体中读取 choices[0].message.content 与 finish_reason。 */
function readChoice(body: unknown): { content: string; finishReason: string | null } | null {
  if (typeof body !== 'object' || body === null) return null;
  const choices = (body as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0] as { message?: unknown; finish_reason?: unknown };
  if (typeof first !== 'object' || first === null) return null;
  const message = first.message as { content?: unknown } | undefined;
  if (!message || typeof message.content !== 'string') return null;
  const finishReason =
    typeof first.finish_reason === 'string' ? first.finish_reason : null;
  return { content: message.content, finishReason };
}

/** 读取 token 用量。 */
function readUsage(
  body: unknown
): { promptTokens: number; completionTokens: number; totalTokens: number } | null {
  if (typeof body !== 'object' || body === null) return null;
  const usage = (body as { usage?: unknown }).usage;
  if (typeof usage !== 'object' || usage === null) return null;
  const obj = usage as {
    prompt_tokens?: unknown;
    completion_tokens?: unknown;
    total_tokens?: unknown;
  };
  const promptTokens = typeof obj.prompt_tokens === 'number' ? obj.prompt_tokens : 0;
  const completionTokens =
    typeof obj.completion_tokens === 'number' ? obj.completion_tokens : 0;
  const totalTokens =
    typeof obj.total_tokens === 'number'
      ? obj.total_tokens
      : promptTokens + completionTokens;
  return { promptTokens, completionTokens, totalTokens };
}

/**
 * 生成结构化纪要。
 */
export async function summarize(
  segments: TranscriptSegment[],
  focus: FocusMode,
  apiKey: string,
  options: { fetchImpl?: FetchLike; signal?: AbortSignal } = {}
): Promise<SummaryResult> {
  const doFetch = options.fetchImpl ?? (fetch as unknown as FetchLike);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SUMMARY_TIMEOUT_MS);
  const onExternalAbort = (): void => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort);

  try {
    const body = {
      model: HUABASE_MODEL_ID,
      stream: false,
      temperature: 0,
      max_tokens: 8192,
      messages: [
        { role: 'system', content: buildSystemPrompt() },
        { role: 'user', content: buildUserMessage(segments, focus) },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'meeting_minutes',
          strict: true,
          schema: MINUTES_SCHEMA,
        },
      },
    };

    const response = await doFetch(HUABASE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      redirect: 'error',
    });

    if (!response.ok) {
      let errorBody: unknown = null;
      try {
        errorBody = await response.json();
      } catch {
        errorBody = null;
      }
      throw new SummaryError(
        classifyProviderError('huabase', response.status, errorBody),
        '纪要生成失败'
      );
    }

    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch {
      throw new SummaryError('INVALID_MODEL_OUTPUT', '纪要响应不是合法 JSON');
    }

    const choice = readChoice(parsed);
    if (!choice) {
      throw new SummaryError('INVALID_MODEL_OUTPUT', '纪要响应缺少有效内容');
    }
    // 只接受正常结束的响应
    if (choice.finishReason !== 'stop') {
      throw new SummaryError('INVALID_MODEL_OUTPUT', '纪要响应未正常结束');
    }

    let content: unknown;
    try {
      content = JSON.parse(choice.content);
    } catch {
      throw new SummaryError('INVALID_MODEL_OUTPUT', '纪要内容不是合法 JSON');
    }

    const minutes = validateMinutes(content, segments);
    if (!minutes) {
      throw new SummaryError('INVALID_MODEL_OUTPUT', '纪要内容未通过本地校验');
    }

    return { minutes, usage: readUsage(parsed) };
  } catch (err) {
    if (err instanceof SummaryError) throw err;
    if (isAbortError(err)) {
      throw new SummaryError('TIMEOUT', '纪要请求超时或被取消');
    }
    throw new SummaryError(classifyNetworkError(err), '纪要请求失败');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

/** 模型列表查询结果。 */
export type ModelsResult =
  | { status: 'ok'; modelIds: string[] }
  | { status: 'permission_denied' }
  | { status: 'error'; code: ErrorCode };

/**
 * 查询模型列表。
 *
 * 只确认模型列表可读或报告权限受限，不视为严格 Schema 已验证。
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
    const response = await doFetch(HUABASE_MODELS_URL, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
      redirect: 'error',
    });
    if (response.status === 401 || response.status === 403) {
      return { status: 'permission_denied' };
    }
    if (!response.ok) {
      return { status: 'error', code: classifyProviderError('huabase', response.status, null) };
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return { status: 'error', code: 'SERVICE_ERROR' };
    }
    const data = Array.isArray(body)
      ? body
      : typeof body === 'object' && body !== null
        ? ((body as { data?: unknown }).data as unknown)
        : null;
    if (!Array.isArray(data)) {
      return { status: 'error', code: 'SERVICE_ERROR' };
    }
    const modelIds = data
      .map((item) => (item as { id?: unknown })?.id)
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
