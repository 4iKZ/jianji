import { ExportFormat, MeetingRecord, MinutesTemplate } from '../types/meeting';

export function formatConclusionsText(meeting: MeetingRecord): string {
  const lines: string[] = [
    `${meeting.title}`,
    `时间：${meeting.dateTime} · 时长：${meeting.duration}`,
    `参会人：${meeting.attendees.join('、')}`,
    '',
    '【核心结论】',
    ...meeting.conclusions.map((c, idx) => `${idx + 1}. ${c.title}：${c.detail}`),
  ];

  if (meeting.todos.length > 0) {
    lines.push('', '【行动项与负责人】');
    meeting.todos.forEach((t) => {
      lines.push(`- [${t.done ? 'x' : ' '}] ${t.text}（${t.assignee} · ${t.dueText}）`);
    });
  }

  return lines.join('\n');
}

export function buildMarkdownDocument(meeting: MeetingRecord): string {
  const lines: string[] = [
    `# ${meeting.title}`,
    '',
    `- **会议时间**：${meeting.dateTime}`,
    `- **会议时长**：${meeting.duration}`,
    `- **参会人员**：${meeting.attendees.join('、')}`,
    `- **纪要状态**：${meeting.status === 'completed' ? '已完成' : '待确认'}`,
    '',
    '## 摘要',
    meeting.executiveSummary,
    '',
    '## 核心结论',
    ...meeting.conclusions.map(
      (c, i) => `${i + 1}. **${c.title}**\n   ${c.detail}`
    ),
    '',
    '## 风险与待确认',
    ...(meeting.risks.length > 0
      ? meeting.risks.map((r) => `- **${r.title}**：${r.detail}`)
      : ['- 暂无未决风险']),
    '',
    '## 行动项与负责人',
    ...meeting.todos.map(
      (t) => `- [${t.done ? 'x' : ' '}] ${t.text} — *${t.assignee}* (${t.dueText})`
    ),
    '',
    '## 原文逐字稿',
    ...meeting.transcript.map(
      (line) => `**[${line.timestamp}] ${line.speaker}**：${line.text}`
    ),
    '',
  ];
  return lines.join('\n');
}

export function downloadMeetingExport(
  meeting: MeetingRecord,
  format: ExportFormat
): void {
  const safeName = meeting.title.replace(/[\\/:*?"<>|]/g, '_');

  if (format === 'docx') {
    const htmlContent = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="zh-CN">
<head><meta charset="utf-8"><title>${meeting.title}</title></head>
<body style="font-family: 'Noto Sans SC', sans-serif; line-height: 1.6; color: #181C1A;">
  <h1>${meeting.title}</h1>
  <p><strong>会议时间：</strong>${meeting.dateTime} &nbsp;|&nbsp; <strong>时长：</strong>${meeting.duration} &nbsp;|&nbsp; <strong>参会人：</strong>${meeting.attendees.join('、')}</p>
  <h2>摘要</h2>
  <p>${meeting.executiveSummary}</p>
  <h2>核心结论</h2>
  <ol>${meeting.conclusions
    .map((c) => `<li><strong>${c.title}</strong><br/>${c.detail}</li>`)
    .join('')}</ol>
  <h2>风险与待确认</h2>
  <ul>${meeting.risks
    .map((r) => `<li><strong>${r.title}</strong>：${r.detail}</li>`)
    .join('')}</ul>
  <h2>行动项与负责人</h2>
  <ul>${meeting.todos
    .map(
      (t) =>
        `<li>[${t.done ? '已完成' : '待办'}] ${t.text}（${t.assignee} · ${t.dueText}）</li>`
    )
    .join('')}</ul>
  <h2>原文逐字稿</h2>
  ${meeting.transcript
    .map(
      (line) =>
        `<p><strong>[${line.timestamp}] ${line.speaker}：</strong>${line.text}</p>`
    )
    .join('')}
</body></html>`;
    const blob = new Blob(['\ufeff', htmlContent], {
      type: 'application/msword;charset=utf-8',
    });
    triggerDownload(blob, `${safeName}.docx`);
    return;
  }

  const md = buildMarkdownDocument(meeting);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  triggerDownload(blob, `${safeName}.md`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function generateTemplateFromPrompt(prompt: string): MinutesTemplate {
  const trimmed = prompt.trim();
  const isSales = /销售|客户|拜访|预算|商机/.test(trimmed);
  const isStandup = /站会|每日|昨日|今日|阻塞/.test(trimmed);
  const isRetro = /复盘|踩坑|改进|事故/.test(trimmed);

  if (isSales) {
    return {
      id: `tpl-${Date.now()}`,
      name: '销售拜访复盘',
      scene: '客户拜访 / 商机推进 / 方案汇报',
      summary: '聚焦客户预算范围、核心顾虑、决策链态度与下周跟进动作。',
      isDefault: false,
      sections: [
        { id: `s-${Date.now()}-1`, label: '01 客户预算与采购周期', enabled: true },
        { id: `s-${Date.now()}-2`, label: '02 核心顾虑与竞品对比', enabled: true },
        { id: `s-${Date.now()}-3`, label: '03 关键决策人态度评估', enabled: true },
        { id: `s-${Date.now()}-4`, label: '04 下周跟进动作与责任人', enabled: true },
      ],
      promptInstruction: trimmed,
    };
  }

  if (isStandup) {
    return {
      id: `tpl-${Date.now()}`,
      name: '每日研发站会',
      scene: '敏捷站会 / 研发晨会 / 迭代同步',
      summary: '按昨日完成、今日计划与当前阻塞三部分精简输出。',
      isDefault: false,
      sections: [
        { id: `s-${Date.now()}-1`, label: '01 昨日完成事项', enabled: true },
        { id: `s-${Date.now()}-2`, label: '02 今日研发计划', enabled: true },
        { id: `s-${Date.now()}-3`, label: '03 当前阻塞与协助需求', enabled: true },
        { id: `s-${Date.now()}-4`, label: '04 分发言人原文逐字稿', enabled: false },
      ],
      promptInstruction: trimmed,
    };
  }

  if (isRetro) {
    return {
      id: `tpl-${Date.now()}`,
      name: '项目复盘纪要',
      scene: '故障复盘 / 阶段总结 / 交付回溯',
      summary: '还原事件时间线、定位根因与踩坑原因，固化可落地的改进措施。',
      isDefault: false,
      sections: [
        { id: `s-${Date.now()}-1`, label: '01 目标达成与时间线回顾', enabled: true },
        { id: `s-${Date.now()}-2`, label: '02 踩坑原因与根因分析', enabled: true },
        { id: `s-${Date.now()}-3`, label: '03 长期改进措施与防呆机制', enabled: true },
        { id: `s-${Date.now()}-4`, label: '04 行动项与验收负责人', enabled: true },
      ],
      promptInstruction: trimmed,
    };
  }

  const shortTitle = trimmed
    .replace(/^(帮我)?生成(一个)?/, '')
    .replace(/模板.*$/, '')
    .trim()
    .slice(0, 14) || '自定义纪要模板';

  return {
    id: `tpl-${Date.now()}`,
    name: shortTitle,
    scene: '通用业务沟通 / 专项讨论',
    summary: `依据指令自动生成：${trimmed.slice(0, 42)}${trimmed.length > 42 ? '…' : ''}`,
    isDefault: false,
    sections: [
      { id: `s-${Date.now()}-1`, label: '01 核心讨论结论', enabled: true },
      { id: `s-${Date.now()}-2`, label: '02 关键争议与待确认项', enabled: true },
      { id: `s-${Date.now()}-3`, label: '03 后续行动项与负责人', enabled: true },
      { id: `s-${Date.now()}-4`, label: '04 分发言人原文逐字稿', enabled: true },
    ],
    promptInstruction: trimmed,
  };
}
