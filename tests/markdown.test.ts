/**
 * Markdown 导出纯函数回归测试。
 *
 * 覆盖 P3 门槛：默认不含逐字稿、勾选后包含、行动项勾选状态、
 * 空负责人/截止时间、证据 ID 与 Windows 文件名清理。
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildConclusionsText,
  buildMarkdownDocument,
  escapeMarkdownText,
  sanitizeExportFileName,
} from '../src/shared/markdown.ts';
import type { MeetingDetail } from '../src/shared/jobs.ts';

const MEETING: MeetingDetail = {
  meetingId: '11111111-1111-4111-8111-111111111111',
  title: '订单[拆分] <方案> #1',
  fileName: '项目评审.wav',
  createdAt: '2026-12-03T02:30:00.000Z',
  durationMs: 754000,
  headline: '确定按租户分库。',
  transcript: [
    { id: 's0001', startMs: 0, speaker: 'S1', text: '我们决定按租户 ID 分库。' },
    { id: 's0002', startMs: 2000, speaker: null, text: '截止时间还没定。' },
  ],
  minutes: {
    summary: '确定按租户 ID 分库，并观察灰度指标。',
    decisions: [{ text: '按租户 ID 分库', evidenceSegmentIds: ['s0001'] }],
    actionItems: [
      {
        text: '跟进分库方案',
        evidenceSegmentIds: ['s0002'],
        assignee: null,
        dueText: null,
      },
    ],
    risks: [],
    openQuestions: [{ text: '截止时间未确认', evidenceSegmentIds: ['s0002'] }],
  },
  completedActionIndices: [],
  generation: {
    transcriptionModel: 'scribe_v2',
    minutesModel: 'qwen3.8-27b',
    transcriptionDurationMs: 1,
    summarizationDurationMs: 1,
    createdAt: '2026-12-03T02:31:00.000Z',
  },
};

test('转义 Markdown 控制字符与 HTML 标记', () => {
  assert.equal(escapeMarkdownText('<script>alert(1)</script>'), '&lt;script&gt;alert\\(1\\)&lt;/script&gt;');
  assert.equal(escapeMarkdownText('[链接](https://example.com)'), '\\[链接\\]\\(https://example.com\\)');
  assert.equal(escapeMarkdownText('a * b # c'), 'a \\* b \\# c');
});

test('默认导出不包含逐字稿，显式选项才追加', () => {
  const without = buildMarkdownDocument(MEETING, [], false);
  assert.ok(!without.includes('原文逐字稿'));
  assert.ok(!without.includes('截止时间还没定'));

  const withTranscript = buildMarkdownDocument(MEETING, [], true);
  assert.ok(withTranscript.includes('## 原文逐字稿'));
  assert.ok(withTranscript.includes('00:00'));
  assert.ok(withTranscript.includes('未识别'));
});

test('行动项按勾选状态输出，未确认负责人与截止时间显示未指定', () => {
  const unchecked = buildMarkdownDocument(MEETING, [], false);
  assert.ok(unchecked.includes('- [ ] 跟进分库方案'));
  assert.ok(unchecked.includes('负责人：未指定；截止：未指定'));

  const checked = buildMarkdownDocument(MEETING, [0], false);
  assert.ok(checked.includes('- [x] 跟进分库方案'));
});

test('决定、风险与待确认带片段出处，缺失列表明确标注', () => {
  const doc = buildMarkdownDocument(MEETING, [], false);
  assert.ok(doc.includes('- 按租户 ID 分库（出处：s0001）'));
  assert.ok(doc.includes('## 风险\n- 暂无风险'));
  assert.ok(doc.includes('- 截止时间未确认（出处：s0002）'));
});

test('标题与模型文本不作为 HTML 或意外链接执行', () => {
  const doc = buildMarkdownDocument(MEETING, [], false);
  assert.ok(doc.startsWith('# 订单\\[拆分\\] &lt;方案&gt; \\#1'));
  assert.ok(!doc.includes('<方案>'));
});

test('多行摘要中的列表、标题分隔线和代码缩进按文本导出', () => {
  const meeting = { ...MEETING, minutes: { ...MEETING.minutes, summary: '首行\n---\n1. 条目\n    缩进' } };
  const doc = buildMarkdownDocument(meeting, [], false);
  assert.ok(doc.includes('首行\n\\---\n1\\. 条目\n缩进'));
});

test('复制结论文本包含勾选状态', () => {
  const text = buildConclusionsText(MEETING, [0]);
  assert.ok(text.includes('[x] 跟进分库方案（负责人：未指定 · 截止：未指定）'));
  assert.ok(text.includes('【决定】'));
});

test('导出文件名清理 Windows 非法字符、保留名与尾部点空格', () => {
  assert.equal(sanitizeExportFileName('a<b>c:d"e/f\\g|h?i*j'), 'a b c d e f g h i j');
  assert.equal(sanitizeExportFileName(' 会议纪要.  '), '会议纪要');
  assert.equal(sanitizeExportFileName('CON'), '_CON');
  assert.equal(sanitizeExportFileName('CON.周会'), '_CON.周会');
  assert.equal(sanitizeExportFileName(''), '会议纪要');
});
