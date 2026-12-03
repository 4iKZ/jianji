/**
 * 纪要的纯格式化逻辑。
 *
 * 输入 IPC 返回的 MeetingDetail 与行动项勾选状态，输出 UTF-8 Markdown 或
 * 复制到剪贴板的纯文本。模型文本一律按文本处理，转义 Markdown 控制字符
 * 与 HTML 标记，避免意外链接或标签。
 */
import type { EvidenceItem, MeetingDetail } from './jobs.ts';
import { formatDateTime, formatDurationMs, formatTimestamp } from './format.ts';

/** Windows 保留文件名。 */
const RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/i;

/** 转义 Markdown 控制字符与 HTML 标记。 */
export function escapeMarkdownText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/([\\`*_{}\[\]()#|~])/g, '\\$1');
}

/** 单行文本：转义后压平换行。 */
function inlineText(text: string): string {
  return escapeMarkdownText(text.replace(/\r?\n/g, ' ')).trim();
}

/** 多行文本：逐行转义，保留段落。 */
function blockText(text: string): string {
  return text
    .split(/\r\n?|\n/)
    .map((line) => escapeMarkdownText(line.trim())
      .replace(/^([-+=])/, '\\$1')
      .replace(/^(\d{1,9})\.(?=\s)/, '$1\\.'))
    .join('\n');
}

/** 证据出处标注。 */
function evidenceNote(ids: string[]): string {
  return ids.length > 0 ? `（出处：${ids.join('、')}）` : '';
}

/** 生成 Windows 可用的 Markdown 文件名（不含扩展名）。 */
export function sanitizeExportFileName(title: string): string {
  let name = title
    .replace(/[\u0000-\u001f<>:"/\\|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '');
  if (!name) name = '会议纪要';
  name = name.slice(0, 80).replace(/[. ]+$/g, '');
  if (RESERVED_NAMES.test(name.split('.')[0].trimEnd())) name = `_${name}`;
  return name || '会议纪要';
}

/** 逐条输出带出处的条目。 */
function evidenceLines(items: EvidenceItem[]): string[] {
  return items.map((item) => `- ${inlineText(item.text)}${evidenceNote(item.evidenceSegmentIds)}`);
}

/** 供「复制结论」使用的纯文本。 */
export function buildConclusionsText(
  meeting: MeetingDetail,
  completedActionIndices: number[]
): string {
  const completed = new Set(completedActionIndices);
  const lines: string[] = [
    meeting.title,
    `导入日期：${formatDateTime(meeting.createdAt)} · 时长：${formatDurationMs(meeting.durationMs)}`,
    '',
    '【摘要】',
    meeting.minutes.summary,
    '',
    '【决定】',
    ...(meeting.minutes.decisions.length > 0
      ? meeting.minutes.decisions.map(
          (item, index) => `${index + 1}. ${item.text}${evidenceNote(item.evidenceSegmentIds)}`
        )
      : ['暂无已明确的决定']),
    '',
    '【行动项】',
    ...(meeting.minutes.actionItems.length > 0
      ? meeting.minutes.actionItems.map((item, index) => {
          const assignee = item.assignee ?? '未指定';
          const due = item.dueText ?? '未指定';
          return `- [${completed.has(index) ? 'x' : ' '}] ${item.text}（负责人：${assignee} · 截止：${due}）`;
        })
      : ['暂无行动项']),
  ];
  return lines.join('\n');
}

/** 生成 Markdown 正文。逐字稿默认不包含，由调用方显式开启。 */
export function buildMarkdownDocument(
  meeting: MeetingDetail,
  completedActionIndices: number[],
  includeTranscript: boolean
): string {
  const completed = new Set(completedActionIndices);
  const lines: string[] = [
    `# ${inlineText(meeting.title)}`,
    '',
    `- **导入日期**：${formatDateTime(meeting.createdAt)}`,
    `- **录音时长**：${formatDurationMs(meeting.durationMs)}`,
    `- **源文件**：${inlineText(meeting.fileName)}`,
    '',
    '## 摘要',
    blockText(meeting.minutes.summary),
    '',
    '## 决定',
    ...(meeting.minutes.decisions.length > 0
      ? evidenceLines(meeting.minutes.decisions)
      : ['- 暂无已明确的决定']),
    '',
    '## 行动项',
    ...(meeting.minutes.actionItems.length > 0
      ? meeting.minutes.actionItems.map((item, index) => {
          const assignee = item.assignee ? inlineText(item.assignee) : '未指定';
          const due = item.dueText ? inlineText(item.dueText) : '未指定';
          return `- [${completed.has(index) ? 'x' : ' '}] ${inlineText(item.text)} — 负责人：${assignee}；截止：${due}${evidenceNote(item.evidenceSegmentIds)}`;
        })
      : ['- 暂无行动项']),
    '',
    '## 风险',
    ...(meeting.minutes.risks.length > 0 ? evidenceLines(meeting.minutes.risks) : ['- 暂无风险']),
    '',
    '## 待确认事项',
    ...(meeting.minutes.openQuestions.length > 0
      ? evidenceLines(meeting.minutes.openQuestions)
      : ['- 暂无待确认事项']),
  ];

  if (includeTranscript) {
    lines.push(
      '',
      '## 原文逐字稿',
      ...meeting.transcript.map(
        (segment) =>
          `- \`${segment.id}\` **[${formatTimestamp(segment.startMs)}] ${
            segment.speaker ? inlineText(segment.speaker) : '未识别'
          }**：${inlineText(segment.text)}`
      )
    );
  }

  lines.push('');
  return lines.join('\n');
}
