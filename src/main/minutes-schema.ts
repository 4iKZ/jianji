/**
 * 纪要的数据契约。
 *
 * 严格 JSON Schema 与本地校验在这里，P2 与 P3 共用同一套字段约定，
 * 避免渲染进程再猜模型原始输出的形状。
 */
import type {
  ActionItem,
  EvidenceItem,
  FocusMode,
  Minutes,
  TranscriptSegment,
} from '../shared/jobs.ts';

/**
 * 严格 JSON Schema。
 *
 * 各对象显式列出所有必需字段并设置 additionalProperties: false，
 * 可空字段用字符串与 null 的联合类型。
 */
export const MINUTES_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'decisions', 'actionItems', 'risks', 'openQuestions'],
  properties: {
    summary: { type: 'string' },
    decisions: { type: 'array', items: { $ref: '#/$defs/evidenceItem' } },
    actionItems: { type: 'array', items: { $ref: '#/$defs/actionItem' } },
    risks: { type: 'array', items: { $ref: '#/$defs/evidenceItem' } },
    openQuestions: { type: 'array', items: { $ref: '#/$defs/evidenceItem' } },
  },
  $defs: {
    evidenceItem: {
      type: 'object',
      additionalProperties: false,
      required: ['text', 'evidenceSegmentIds'],
      properties: {
        text: { type: 'string' },
        evidenceSegmentIds: { type: 'array', items: { type: 'string' } },
      },
    },
    actionItem: {
      type: 'object',
      additionalProperties: false,
      required: ['text', 'evidenceSegmentIds', 'assignee', 'dueText'],
      properties: {
        text: { type: 'string' },
        evidenceSegmentIds: { type: 'array', items: { type: 'string' } },
        assignee: { type: ['string', 'null'] },
        dueText: { type: ['string', 'null'] },
      },
    },
  },
} as const;

/** 关注重点的说明，用于 system 消息。 */
const FOCUS_HINT: Record<FocusMode, string> = {
  summary: '重点概括整体结论与关键进展。',
  architecture: '重点提炼技术架构、接口边界与数据流方面的决定。',
  todos: '重点提炼待办行动项、负责人与截止时间。',
};

/** 构造 system 消息。要求按证据输出简体中文纪要。 */
export function buildSystemPrompt(): string {
  return [
    '你是一名会议纪要助手。请根据给出的逐字稿片段，输出结构化的简体中文会议纪要。',
    '严格规则：',
    '1. 只使用逐字稿中明确出现的信息，不得推断录音中未出现的姓名、身份、承诺或结论。',
    '2. 每一条决定、行动项、风险与待确认事项都必须给出至少一个证据片段 ID。',
    '3. 录音中没有明确确认的负责人或截止时间，必须填 null，不得编造。',
    '4. 如果某类内容在录音中没有出现，对应列表留空数组。',
    '5. summary 必须非空，概括会议的核心结论。',
    '6. 只输出 JSON，不要输出解释性文字或代码块标记。',
  ].join('\n');
}

/** 构造 user 消息。只传片段 ID、逐字稿文本和 focus。 */
export function buildUserMessage(
  segments: TranscriptSegment[],
  focus: FocusMode
): string {
  const body = segments.map((s) => `[${s.id}] ${s.text}`).join('\n');
  return [`关注重点：${FOCUS_HINT[focus]}`, '', '逐字稿片段：', body].join('\n');
}

/** 校验单个证据条目。 */
function parseEvidenceItem(
  raw: unknown,
  validSegmentIds: Set<string>
): EvidenceItem | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as { text?: unknown; evidenceSegmentIds?: unknown };
  if (typeof obj.text !== 'string' || obj.text.trim().length === 0) return null;
  if (!Array.isArray(obj.evidenceSegmentIds)) return null;
  const ids = obj.evidenceSegmentIds.filter(
    (id): id is string => typeof id === 'string' && validSegmentIds.has(id)
  );
  // 每个条目至少引用一个有效片段 ID
  if (ids.length === 0) return null;
  return { text: obj.text.trim(), evidenceSegmentIds: ids };
}

/** 校验行动项。 */
function parseActionItem(
  raw: unknown,
  validSegmentIds: Set<string>
): ActionItem | null {
  const base = parseEvidenceItem(raw, validSegmentIds);
  if (!base) return null;
  const obj = raw as { assignee?: unknown; dueText?: unknown };
  const assignee =
    typeof obj.assignee === 'string' && obj.assignee.trim() ? obj.assignee.trim() : null;
  const dueText =
    typeof obj.dueText === 'string' && obj.dueText.trim() ? obj.dueText.trim() : null;
  return { ...base, assignee, dueText };
}

/** 校验条目列表。 */
function parseList<T>(
  raw: unknown,
  validSegmentIds: Set<string>,
  parseItem: (item: unknown, ids: Set<string>) => T | null
): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  for (const item of raw) {
    const parsed = parseItem(item, validSegmentIds);
    if (parsed) out.push(parsed);
  }
  return out;
}

/**
 * 校验模型返回的纪要。
 *
 * summary 必须非空；列表可空；每条目至少引用一个有效片段 ID；
 * 未确认的负责人和截止时间为 null。
 */
export function validateMinutes(
  raw: unknown,
  segments: TranscriptSegment[]
): Minutes | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as {
    summary?: unknown;
    decisions?: unknown;
    actionItems?: unknown;
    risks?: unknown;
    openQuestions?: unknown;
  };
  if (typeof obj.summary !== 'string' || obj.summary.trim().length === 0) return null;
  const validSegmentIds = new Set(segments.map((s) => s.id));

  return {
    summary: obj.summary.trim(),
    decisions: parseList(obj.decisions, validSegmentIds, parseEvidenceItem),
    actionItems: parseList(obj.actionItems, validSegmentIds, parseActionItem),
    risks: parseList(obj.risks, validSegmentIds, parseEvidenceItem),
    openQuestions: parseList(obj.openQuestions, validSegmentIds, parseEvidenceItem),
  };
}
