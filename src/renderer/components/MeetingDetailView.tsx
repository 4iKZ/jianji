import React, { useEffect, useState } from 'react';
import type { MeetingDetail } from '../../shared/jobs';
import { formatDateTime, formatDurationMs, formatTimestamp } from '../../shared/format';
import { buildConclusionsText } from '../../shared/markdown';
import { MeetingSummaryPanel } from './MeetingSummaryPanel';

interface MeetingDetailViewProps {
  meeting: MeetingDetail;
  onBack: () => void;
  onToggleAction: (index: number, done: boolean) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
  onExport: (includeTranscript: boolean) => Promise<'saved' | 'cancelled' | 'error'>;
  onNotify: (message: string) => void;
}

export const MeetingDetailView: React.FC<MeetingDetailViewProps> = ({
  meeting,
  onBack,
  onToggleAction,
  onDelete,
  onExport,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'transcript'>('summary');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [includeTranscript, setIncludeTranscript] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingAction, setPendingAction] = useState<number | null>(null);

  const completed = new Set(meeting.completedActionIndices);

  useEffect(() => {
    if (!highlightId || activeTab !== 'transcript') return;
    document
      .getElementById(`segment-${highlightId}`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [highlightId, activeTab]);

  const revealEvidence = (id: string) => {
    setHighlightId(id);
    setActiveTab('transcript');
  };

  const handleCopy = async () => {
    const text = buildConclusionsText(meeting, meeting.completedActionIndices);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('摘要、决定与行动项已复制到剪贴板');
    } catch {
      onNotify('复制失败，当前环境不允许写入剪贴板');
    }
  };

  const handleExport = async () => {
    setExporting(true);
    const result = await onExport(includeTranscript);
    setExporting(false);
    if (result === 'saved') onNotify('已导出 Markdown');
    else if (result === 'cancelled') onNotify('已取消导出');
    else onNotify('导出失败，请使用 .md 文件名并检查目标位置');
  };

  const handleDelete = async () => {
    setDeleting(true);
    const ok = await onDelete();
    setDeleting(false);
    if (!ok) {
      onNotify('删除失败，本地纪要仍然保留');
      setConfirmDelete(false);
    }
  };

  const handleToggleAction = async (index: number, done: boolean) => {
    setPendingAction(index);
    const ok = await onToggleAction(index, done);
    setPendingAction(null);
    if (!ok) onNotify('行动项保存失败，勾选状态未改变');
  };

  return (
    <div className="max-w-[920px] mx-auto flex flex-col gap-gutter-xl">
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

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                content_copy
              </span>
              <span className="font-label text-label-lg">复制结论</span>
            </button>

            <label className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant cursor-pointer">
              <input
                type="checkbox"
                checked={includeTranscript}
                onChange={(event) => setIncludeTranscript(event.target.checked)}
                className="w-4 h-4 shrink-0 cursor-pointer"
              />
              包含逐字稿
            </label>
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={exporting}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                download
              </span>
              <span className="font-label text-label-lg">
                {exporting ? '导出中...' : '导出 Markdown'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-error border border-light-outline-variant hover:bg-light-error-container/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                delete
              </span>
              <span className="font-label text-label-lg">删除</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-light-on-surface">{meeting.title}</h1>
          <div className="flex flex-wrap items-center gap-gutter-lg font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            <span>导入于 {formatDateTime(meeting.createdAt)}</span>
            <span>时长 {formatDurationMs(meeting.durationMs)}</span>
            <span className="truncate">源文件 {meeting.fileName}</span>
          </div>
        </div>

        {confirmDelete && (
          <div
            role="alertdialog"
            aria-label="确认删除本地纪要"
            className="rounded-sm border border-light-error/40 bg-light-error-container/40 px-gutter-md py-gutter-md flex flex-col gap-gutter-sm"
          >
            <p className="font-label text-label-lg text-light-on-error-container">
              删除这条本地纪要及其任务草稿？此操作不影响云服务中的数据，源录音与你导出的文件仍由你保管。
              如果本地还有未完成的转写记录清理，删除后将不再尝试。
            </p>
            <div className="flex flex-wrap gap-gutter-sm">
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-error text-light-on-error hover:opacity-90 disabled:opacity-50 font-label text-label-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {deleting ? '删除中...' : '确认删除'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-50 font-label text-label-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                取消
              </button>
            </div>
          </div>
        )}
      </header>

      <div className="flex flex-col gap-gutter-xl">
        <div
          role="tablist"
          aria-label="纪要视图切换"
          className="flex items-center gap-gutter-xl border-b border-light-outline-variant"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'summary'}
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
            aria-selected={activeTab === 'transcript'}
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

        {activeTab === 'summary' && (
          <MeetingSummaryPanel
            meeting={meeting}
            completed={completed}
            pendingAction={pendingAction}
            onToggleAction={(index, done) => void handleToggleAction(index, done)}
            onRevealEvidence={revealEvidence}
          />
        )}

        {activeTab === 'transcript' && (
          <div
            role="tabpanel"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg"
          >
            {meeting.transcript.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                没有可展示的逐字稿片段。
              </p>
            ) : (
              meeting.transcript.map((segment) => (
                <article
                  key={segment.id}
                  id={`segment-${segment.id}`}
                  className={`flex gap-gutter-lg rounded-sm ${
                    highlightId === segment.id
                      ? 'bg-accent-container/50 border border-accent/40 p-gutter-md'
                      : ''
                  }`}
                >
                  <div className="w-24 shrink-0 flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-lg text-light-on-surface">
                      {segment.speaker ?? '未识别'}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {formatTimestamp(segment.startMs)}
                    </span>
                    <span className="font-mono text-[11px] text-light-on-surface-variant">
                      {segment.id}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty flex-1">
                    {segment.text}
                  </p>
                </article>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
