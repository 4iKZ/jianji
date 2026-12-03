/**
 * 逐字稿构建。
 *
 * 纯函数：把 ElevenLabs 的 words 列表转成带时间与匿名说话人的片段。
 * 规则：
 * - 按返回顺序读取，保留 word 与原有 spacing，忽略 audio_event
 * - 说话人切换、距片段首词达到 30 秒、或纳入下一词会超过 500 字时在词边界拆段
 * - speaker_id 按首次出现顺序映射为 S1、S2……，缺失时用 null
 * - 合法秒值取整转换为毫秒，时间缺失用 null
 */
import type { TranscriptSegment } from '../shared/jobs.ts';

/** 单个片段的最大字符数。 */
export const MAX_SEGMENT_CHARS = 500;

/** 片段内相邻词的最大时间跨度（毫秒）。 */
export const MAX_SEGMENT_SPAN_MS = 30_000;

/** ElevenLabs 返回的单个词项。 */
export interface ElevenLabsWord {
  text: string;
  type: 'word' | 'spacing' | 'audio_event';
  start?: number | null;
  end?: number | null;
  speaker_id?: string | null;
}

/** 转换结果。 */
export interface TranscriptBuildResult {
  segments: TranscriptSegment[];
  /** 时间顺序反常或超出录音时长 */
  invalidReason?: 'time_order' | 'beyond_duration';
}

/** 合法秒值 → 毫秒整数；缺失或非法时返回 null。 */
function toMs(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 1000);
}

/** 片段 ID：s0001、s0002…… */
function segmentId(index: number): string {
  return `s${String(index).padStart(4, '0')}`;
}

/**
 * 构建逐字稿片段。
 *
 * @param words ElevenLabs 返回的 words 列表
 * @param audioDurationMs 录音时长，用于检查词时间是否越界
 */
export function buildTranscript(
  words: ElevenLabsWord[],
  audioDurationMs?: number | null
): TranscriptBuildResult {
  // 只保留有内容的词项，spacing 作为分隔符保留，audio_event 忽略
  const items: { text: string; startMs: number | null; speaker: string | null }[] = [];
  for (const word of words) {
    if (!word || word.type === 'audio_event') continue;
    if (word.type === 'spacing') {
      // spacing 项的文本是空白，保留到前一段末尾
      if (items.length > 0 && word.text) {
        items[items.length - 1].text += word.text;
      }
      continue;
    }
    items.push({
      text: word.text ?? '',
      startMs: toMs(word.start),
      speaker: word.speaker_id ?? null,
    });
  }

  const segments: TranscriptSegment[] = [];
  const speakerMap = new Map<string, string>();

  let current: { text: string; startMs: number | null; speaker: string | null } | null = null;
  let currentFirstStartMs: number | null = null;
  let currentSpeakerKey: string | null = null;
  /** 上一个词项的起始时间，用于检查段内时间是否回退 */
  let lastStartMs: number | null = null;

  const flush = (): void => {
    if (!current) return;
    const text = current.text.trim();
    if (text.length > 0) {
      segments.push({
        id: segmentId(segments.length + 1),
        startMs: current.startMs,
        speaker: current.speaker,
        text,
      });
    }
    current = null;
    currentFirstStartMs = null;
    currentSpeakerKey = null;
  };

  for (const item of items) {
    // 时间顺序反常：与上一个词项比较，而不是与片段首词比较
    if (item.startMs !== null && lastStartMs !== null && item.startMs < lastStartMs) {
      return { segments: [], invalidReason: 'time_order' };
    }
    if (item.startMs !== null) lastStartMs = item.startMs;
    // 词时间超出录音时长
    if (
      item.startMs !== null &&
      audioDurationMs !== null &&
      audioDurationMs !== undefined &&
      item.startMs > audioDurationMs
    ) {
      return { segments: [], invalidReason: 'beyond_duration' };
    }

    const speakerKey = item.speaker;
    let speakerLabel: string | null = null;
    if (speakerKey) {
      let label = speakerMap.get(speakerKey);
      if (!label) {
        label = `S${speakerMap.size + 1}`;
        speakerMap.set(speakerKey, label);
      }
      speakerLabel = label;
    }

    let shouldSplit = false;
    if (current) {
      // 说话人切换
      if (speakerKey !== currentSpeakerKey) shouldSplit = true;
      // 距片段首词达到 30 秒
      if (
        item.startMs !== null &&
        currentFirstStartMs !== null &&
        item.startMs - currentFirstStartMs >= MAX_SEGMENT_SPAN_MS
      ) {
        shouldSplit = true;
      }
      // 纳入下一词会超过 500 字
      if (current.text.length + item.text.length > MAX_SEGMENT_CHARS) shouldSplit = true;
    }

    if (shouldSplit) flush();

    if (!current) {
      current = { text: item.text, startMs: item.startMs, speaker: speakerLabel };
      currentFirstStartMs = item.startMs;
      currentSpeakerKey = speakerKey;
    } else {
      current.text += item.text;
    }
  }
  flush();

  return { segments };
}

/**
 * 无可用词项时的降级：按文本切分片段，时间和说话人置空。
 */
export function buildTextOnlyTranscript(text: string): TranscriptSegment[] {
  const clean = text.trim();
  if (!clean) return [];
  const segments: TranscriptSegment[] = [];
  let buffer = '';
  // 以空白为切分点累积，单段不超过 500 字
  for (const token of clean.split(/\s+/)) {
    if (!token) continue;
    if (buffer.length + token.length + 1 > MAX_SEGMENT_CHARS && buffer.length > 0) {
      segments.push({ id: segmentId(segments.length + 1), startMs: null, speaker: null, text: buffer });
      buffer = '';
    }
    buffer = buffer ? `${buffer} ${token}` : token;
  }
  if (buffer) {
    segments.push({ id: segmentId(segments.length + 1), startMs: null, speaker: null, text: buffer });
  }
  return segments;
}
