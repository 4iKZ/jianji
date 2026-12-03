import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { MeetingSummary } from '../../shared/jobs';
import { formatDateTime, formatDurationMs } from '../../shared/format';

interface MeetingListViewProps {
  meetings: MeetingSummary[];
  corruptCount: number;
  loading: boolean;
  loadError: string | null;
  onSelectMeeting: (meetingId: string) => void;
  onGoImport: () => void;
}

export const MeetingListView: React.FC<MeetingListViewProps> = ({
  meetings,
  corruptCount,
  loading,
  loadError,
  onSelectMeeting,
  onGoImport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filteredMeetings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return meetings;
    return meetings.filter((meeting) =>
      [meeting.title, meeting.fileName, meeting.headline]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [meetings, searchQuery]);

  return (
    <div className="max-w-[960px] mx-auto flex flex-col gap-gutter-xl">
      <header className="flex flex-wrap items-center justify-between gap-gutter-lg pb-gutter-lg border-b border-light-outline-variant">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">历史纪要</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            共 {meetings.length} 篇本地会议记录 · 历史与导出无需联网
          </p>
        </div>

        <button
          type="button"
          onClick={onGoImport}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            upload_file
          </span>
          <span className="font-label text-label-lg">导入录音</span>
        </button>
      </header>

      {loadError && (
        <div
          role="alert"
          className="rounded-sm bg-light-error-container/60 border border-light-error/30 px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-error-container"
        >
          {loadError}
        </div>
      )}

      {corruptCount > 0 && (
        <div
          role="status"
          className="rounded-sm bg-accent-container border border-accent/30 px-gutter-md py-gutter-sm font-label text-label-lg text-on-accent-container"
        >
          有 {corruptCount} 条本地纪要无法读取，原文件已保留，不会覆盖或删除。
        </div>
      )}

      <section aria-label="检索" className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="w-full max-w-md">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              searchInputRef.current?.focus();
            }}
            className="relative flex items-center bg-light-surface-container-lowest border border-light-outline-variant focus-within:border-light-primary rounded-sm px-gutter-md py-gutter-xs transition-colors duration-state-change ease-state-change"
          >
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant mr-gutter-sm shrink-0"
              aria-hidden="true"
            >
              search
            </span>
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="搜索会议纪要"
              placeholder="搜索会议标题、摘要或源文件名..."
              className="w-full bg-transparent border-0 p-0 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:ring-0 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="清空搜索"
                className="ml-gutter-sm text-light-on-surface-variant hover:text-light-on-surface font-mono text-mono-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                清除
              </button>
            )}
          </form>
        </div>
      </section>

      <section aria-label="会议纪要列表" className="flex flex-col gap-gutter-md">
        {loading && meetings.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-section text-center">
            <p className="font-body text-body-sm text-light-on-surface-variant">正在读取本地纪要...</p>
          </div>
        ) : filteredMeetings.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-section flex flex-col items-center justify-center text-center gap-gutter-md">
            <span
              className="material-symbols-outlined text-[28px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              {meetings.length === 0 ? 'folder_off' : 'search_off'}
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-light-on-surface">
                {meetings.length === 0 ? '还没有本地纪要' : '未找到匹配的会议纪要'}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {meetings.length === 0
                  ? '导入一段 MP3 / WAV 录音，完成后纪要会保存在本机。'
                  : '请尝试更换搜索关键词。'}
              </p>
            </div>
            {meetings.length > 0 ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-label text-label-lg cursor-pointer"
              >
                清空搜索
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoImport}
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
              >
                导入录音
              </button>
            )}
          </div>
        ) : (
          filteredMeetings.map((meeting) => (
            <button
              key={meeting.meetingId}
              type="button"
              onClick={() => onSelectMeeting(meeting.meetingId)}
              className="w-full text-left bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded p-gutter-xl flex flex-col gap-gutter-sm transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary cursor-pointer"
            >
              <header className="w-full flex flex-wrap items-center justify-between gap-gutter-md">
                <h2 className="font-title text-title-md text-light-on-surface truncate">
                  {meeting.title}
                </h2>
                <div className="flex items-center gap-gutter-lg font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  <span>导入于 {formatDateTime(meeting.createdAt)}</span>
                  <span>{formatDurationMs(meeting.durationMs)}</span>
                </div>
              </header>

              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {meeting.headline}
              </p>

              <footer className="w-full flex items-center justify-between gap-gutter-sm pt-gutter-xs text-light-on-surface-variant">
                <span className="font-mono text-mono-sm truncate">源文件：{meeting.fileName}</span>
                <span className="font-label text-label-sm text-light-primary whitespace-nowrap">
                  查看详情 →
                </span>
              </footer>
            </button>
          ))
        )}
      </section>
    </div>
  );
};
