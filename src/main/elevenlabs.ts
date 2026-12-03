/**
 * ElevenLabs 转写适配。
 *
 * 使用主进程原生 fetch，无需供应商 SDK。
 * 一次请求覆盖上传和转写（同步单音轨），超时 600 秒，无上传后轮询。
 * 凭据通过 xi-api-key 请求头传递，域名与模型固定在本模块。
 */
import fs from 'node:fs';
import { classifyNetworkError, classifyProviderError, isAbortError } from './cloud-error.ts';
import { buildTextOnlyTranscript, buildTranscript, type ElevenLabsWord } from './transcript.ts';
import type { ErrorCode, TranscriptSegment } from '../shared/jobs.ts';

/** 转写接口地址，固定不可配置。 */
export const ELEVENLABS_TRANSCRIBE_URL = 'https://api.elevenlabs.io/v1/speech-to-text';

/** 转写记录删除接口地址。 */
export const ELEVENLABS_TRANSCRIPT_URL =
  'https://api.elevenlabs.io/v1/speech-to-text/transcripts';

/** 固定的转写模型。 */
export const ELEVENLABS_MODEL_ID = 'scribe_v2';

/** 转写请求超时（毫秒）。 */
export const TRANSCRIBE_TIMEOUT_MS = 600_000;

/** 转写记录删除超时（毫秒）。 */
export const DELETE_TIMEOUT_MS = 15_000;

/** 转写结果。 */
export interface TranscribeResult {
  /** 转写记录 ID，用于后续清理 */
  transcriptionId: string | null;
  segments: TranscriptSegment[];
  /** 服务报告的已处理音频时长（毫秒） */
  processedAudioMs: number | null;
  /** 脱敏请求信息 */
  requestMeta: Record<string, string | number>;
}

/** 转写失败。 */
export class TranscribeError extends Error {
  readonly code: ErrorCode;
  /** 已取得的转写记录 ID，非空时需要清理 */
  readonly transcriptionId: string | null;

  constructor(code: ErrorCode, message: string, transcriptionId: string | null = null) {
    super(message);
    this.name = 'TranscribeError';
    this.code = code;
    this.transcriptionId = transcriptionId;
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

/** 把秒数转成毫秒，非法值返回 null。 */
function toMs(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 1000);
}

/** 从响应体中取出转写记录 ID。 */
function readTranscriptionId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const value = (body as { transcription_id?: unknown }).transcription_id;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** 从响应体中取出 words 列表。 */
function readWords(body: unknown): ElevenLabsWord[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const words = (body as { words?: unknown }).words;
  if (!Array.isArray(words)) return null;
  return words as ElevenLabsWord[];
}

/**
 * 提交转写。
 *
 * @param filePath 已验证的源文件真实路径
 * @param mime audio/mpeg 或 audio/wav
 * @param uploadName 上传文件名（任务 UUID 加扩展名）
 * @param apiKey ElevenLabs 凭据
 */
export async function transcribe(
  filePath: string,
  mime: string,
  uploadName: string,
  apiKey: string,
  options: {
    fetchImpl?: FetchLike;
    signal?: AbortSignal;
    audioDurationMs?: number | null;
  } = {}
): Promise<TranscribeResult> {
  const doFetch = options.fetchImpl ?? (fetch as unknown as FetchLike);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TRANSCRIBE_TIMEOUT_MS);
  const onExternalAbort = (): void => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort);

  try {
    const blob = await fs.openAsBlob(filePath, { type: mime });
    const form = new FormData();
    form.append('file', blob, uploadName);
    form.append('model_id', ELEVENLABS_MODEL_ID);
    form.append('timestamps_granularity', 'word');
    form.append('diarize', 'true');
    form.append('tag_audio_events', 'false');

    const response = await doFetch(ELEVENLABS_TRANSCRIBE_URL, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey },
      body: form,
      signal: controller.signal,
      redirect: 'error',
    });

    if (!response.ok) {
      let body: unknown = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      throw new TranscribeError(
        classifyProviderError('elevenlabs', response.status, body),
        'ElevenLabs 转写失败'
      );
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new TranscribeError('INVALID_MODEL_OUTPUT', '转写响应不是合法 JSON');
    }

    // 先记录转写记录 ID，再校验内容；失败时由调用方按该 ID 清理
    const transcriptionId = readTranscriptionId(body);
    const words = readWords(body);
    if (!words) {
      throw new TranscribeError('INVALID_MODEL_OUTPUT', '转写响应缺少 words 列表', transcriptionId);
    }

    const built = buildTranscript(words, options.audioDurationMs ?? null);
    if (built.invalidReason === 'time_order') {
      throw new TranscribeError('INVALID_MODEL_OUTPUT', '逐字稿时间顺序反常', transcriptionId);
    }
    if (built.invalidReason === 'beyond_duration') {
      throw new TranscribeError('INVALID_MODEL_OUTPUT', '逐字稿时间超出录音时长', transcriptionId);
    }

    let segments = built.segments;
    if (segments.length === 0) {
      // 有文本但没有可用词项时降级为按文本切分的片段
      const text =
        typeof (body as { text?: unknown }).text === 'string'
          ? ((body as { text: string }).text as string)
          : '';
      segments = buildTextOnlyTranscript(text);
      if (segments.length === 0) {
        throw new TranscribeError('NO_SPEECH', '转写结果没有可用语音文本', transcriptionId);
      }
    }

    const processedAudioMs = toMs((body as { audio_duration_secs?: unknown }).audio_duration_secs);
    const languageCode =
      typeof (body as { language_code?: unknown }).language_code === 'string'
        ? ((body as { language_code: string }).language_code as string)
        : '';

    return {
      transcriptionId,
      segments,
      processedAudioMs,
      requestMeta: {
        modelId: ELEVENLABS_MODEL_ID,
        uploadedName: uploadName,
        ...(languageCode ? { languageCode } : {}),
      },
    };
  } catch (err) {
    if (err instanceof TranscribeError) throw err;
    if (isAbortError(err)) {
      throw new TranscribeError('TIMEOUT', '转写请求超时或被取消');
    }
    throw new TranscribeError(classifyNetworkError(err), '转写请求失败');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

/** 删除转写记录的结果。 */
export type DeleteResult =
  | { status: 'deleted' }
  | { status: 'unknown'; reason: string };

/**
 * 删除已生成的转写记录。
 *
 * 2xx 或针对该 ID 的 404 视为清理完成。失败时保留 ID，由调用方记录未确认。
 */
export async function deleteTranscript(
  transcriptionId: string,
  apiKey: string,
  options: { fetchImpl?: FetchLike; signal?: AbortSignal } = {}
): Promise<DeleteResult> {
  const doFetch = options.fetchImpl ?? (fetch as unknown as FetchLike);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DELETE_TIMEOUT_MS);
  const onExternalAbort = (): void => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort);

  try {
    const response = await doFetch(`${ELEVENLABS_TRANSCRIPT_URL}/${transcriptionId}`, {
      method: 'DELETE',
      headers: { 'xi-api-key': apiKey },
      signal: controller.signal,
      redirect: 'error',
    });
    if (response.ok) return { status: 'deleted' };
    if (response.status === 404) return { status: 'deleted' };
    return { status: 'unknown', reason: `HTTP ${response.status}` };
  } catch (err) {
    return {
      status: 'unknown',
      reason: isAbortError(err) ? '请求中断，结果未知' : '请求失败，结果未知',
    };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}
