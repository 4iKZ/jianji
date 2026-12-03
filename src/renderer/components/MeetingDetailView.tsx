import React, { useState } from 'react';
import { ExportFormat, MeetingRecord } from '../types/meeting';
import { downloadMeetingExport, formatConclusionsText } from '../utils/exportMinutes';

interface MeetingDetailViewProps {
  meeting: MeetingRecord;
  defaultExportFormat: ExportFormat;
  onBack: () => void;
  onToggleTodo: (meetingId: string, todoId: string) => void;
  onToggleStatus: (meetingId: string) => void;
  onNotify: (message: string) => void;
}

export const MeetingDetailView: React.FC<MeetingDetailViewProps> = ({
  meeting,
  defaultExportFormat,
  onBack,
  onToggleTodo,
  onToggleStatus,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'transcript'>('summary');
  const [copied, setCopied] = useState(false);

  const handleCopyConclusions = async () => {
    const text = formatConclusionsText(meeting);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify('核心结论与待办已复制到剪贴板');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('已整理结论文本（当前环境限制直接写入剪贴板）');
    }
  };

  const handleExport = () => {
    downloadMeetingExport(meeting, defaultExportFormat);
    onNotify(
      `已导出为 ${defaultExportFormat === 'docx' ? 'Word (.docx)' : 'Markdown (.md)'}`
    );
  };

  return (
    <div className="max-w-[920px] mx-auto flex flex-col gap-gutter-xl">
      {/* Contextual Header */}
      <header className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-gutter-xs text-light-on-surface-variant hover:text-light-primary font-label text-label-lg transition-colors duration-state-change ease-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>返回历史纪要</span>
          </button>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleCopyConclusions}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {copied ? 'check' : 'content_copy'}
              </span>
              <span className="font-label text-label-lg">
                {copied ? '已复制' : '复制结论'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                download
              </span>
              <span className="font-label text-label-lg">
                {defaultExportFormat === 'docx' ? '导出 Word' : '导出 Markdown'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-md">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {meeting.title}
            </h1>
            <button
              type="button"
              onClick={() => onToggleStatus(meeting.id)}
              title="点击切换纪要确认状态"
              className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm cursor-pointer transition-opacity hover:opacity-85 ${
                meeting.status === 'completed'
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-accent-container text-on-accent-container'
              }`}
            >
              <span className="font-label text-label-sm">
                {meeting.status === 'completed' ? '已完成' : '待确认'}
              </span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-lg font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            <span>{meeting.dateTime}</span>
            <span>时长 {meeting.duration}</span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              参会人：{meeting.attendees.join('、')}
            </span>
          </div>
        </div>
      </header>

      {/* View Switcher Tabs */}
      <div className="flex flex-col gap-gutter-xl">
        <div
          role="tablist"
          aria-label="纪要视图切换"
          className="flex items-center gap-gutter-xl border-b border-light-outline-variant"
        >
          <button
            role="tab"
            type="button"
            id="tab-summary"
            aria-selected={activeTab === 'summary'}
            aria-controls="panel-summary"
            tabIndex={activeTab === 'summary' ? 0 : -1}
            onClick={() => setActiveTab('summary')}
            className={`pb-gutter-md border-b-2 font-label text-label-lg transition-colors duration-state-change ease-state-change cursor-pointer ${
              activeTab === 'summary'
                ? 'border-light-primary text-light-primary'
                : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            结构化摘要与结论
          </button>

          <button
            role="tab"
            type="button"
            id="tab-transcript"
            aria-selected={activeTab === 'transcript'}
            aria-controls="panel-transcript"
            tabIndex={activeTab === 'transcript' ? 0 : -1}
            onClick={() => setActiveTab('transcript')}
            className={`pb-gutter-md border-b-2 font-label text-label-lg transition-colors duration-state-change ease-state-change cursor-pointer ${
              activeTab === 'transcript'
                ? 'border-light-primary text-light-primary'
                : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            原文逐字稿 ({meeting.transcript.length})
          </button>
        </div>

        {/* Panel 1: Structured Summary & Conclusions */}
        {activeTab === 'summary' && (
          <div
            role="tabpanel"
            id="panel-summary"
            aria-labelledby="tab-summary"
            className="flex flex-col gap-gutter-xl"
          >
            {/* 1. Executive Summary */}
            <section className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-lg">
              <p className="font-body text-body-md text-light-on-surface text-pretty max-w-prose">
                {meeting.executiveSummary}
              </p>
            </section>

            {/* 2. Core Conclusions */}
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
                <h2 className="font-title text-title-md text-light-on-surface flex items-center gap-gutter-sm">
                  <span className="w-1.5 h-4 bg-light-primary rounded-sm inline-block" />
                  <span>核心结论</span>
                </h2>
                <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                  {meeting.conclusions.length} 项已拍板
                </span>
              </header>

              <ol className="flex flex-col divide-y divide-light-outline-variant">
                {meeting.conclusions.map((item, idx) => (
                  <li
                    key={item.id}
                    className="py-gutter-md first:pt-0 last:pb-0 flex items-center gap-gutter-md"
                  >
                    <span className="font-mono text-mono-sm text-light-primary tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="flex flex-col gap-gutter-xs">
                      <p className="font-title text-title-md text-light-on-surface">
                        {item.title}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </article>

            {/* 3. Risks & Action Items Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
              {/* Risks / Open Issues */}
              <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md">
                <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    风险与待确认
                  </h2>
                  <span
                    role="status"
                    className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm bg-accent-container text-on-accent-container"
                  >
                    <span className="font-label text-label-sm">
                      {meeting.risks.length} 项关注
                    </span>
                  </span>
                </header>
                {meeting.risks.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    本次会议暂无遗留风险或待确认事项。
                  </p>
                ) : (
                  <ul className="flex flex-col gap-gutter-md">
                    {meeting.risks.map((risk) => (
                      <li key={risk.id} className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-lg text-light-on-surface">
                          {risk.title}
                        </span>
                        <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                          {risk.detail}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </article>

              {/* Action Items */}
              <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md">
                <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    行动项与负责人
                  </h2>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {meeting.todos.length} 项待办
                  </span>
                </header>
                <ul className="flex flex-col gap-gutter-md">
                  {meeting.todos.map((todo) => (
                    <li key={todo.id} className="flex items-center gap-gutter-sm">
                      <input
                        type="checkbox"
                        id={todo.id}
                        checked={todo.done}
                        onChange={() => onToggleTodo(meeting.id, todo.id)}
                        className="w-4 h-4 rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary cursor-pointer shrink-0"
                      />
                      <label
                        htmlFor={todo.id}
                        className="flex flex-col gap-gutter-xs cursor-pointer"
                      >
                        <span
                          className={`font-body text-body-sm ${
                            todo.done
                              ? 'text-light-on-surface-variant line-through'
                              : 'text-light-on-surface'
                          }`}
                        >
                          {todo.text}
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          {todo.assignee} · {todo.done ? '已完成' : todo.dueText}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        )}

        {/* Panel 2: Transcript */}
        {activeTab === 'transcript' && (
          <div
            role="tabpanel"
            id="panel-transcript"
            aria-labelledby="tab-transcript"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg"
          >
            {meeting.transcript.map((line) => (
              <article
                key={line.id}
                className={`flex gap-gutter-lg ${
                  line.isHighlight
                    ? 'bg-accent-container/40 border border-accent/30 rounded-sm p-gutter-md'
                    : ''
                }`}
              >
                <div className="w-24 shrink-0 flex flex-col">
                  <span className="font-label text-label-lg text-light-on-surface">
                    {line.speaker}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {line.timestamp}
                  </span>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty flex-1">
                  {line.text}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
