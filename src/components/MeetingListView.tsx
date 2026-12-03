import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MeetingRecord, MeetingStatus } from '../types/meeting';

interface MeetingListViewProps {
  meetings: MeetingRecord[];
  onSelectMeeting: (meetingId: string) => void;
  onStartRecording: () => void;
  onGoImport: () => void;
}

type FilterTab = 'all' | MeetingStatus;

export const MeetingListView: React.FC<MeetingListViewProps> = ({
  meetings,
  onSelectMeeting,
  onStartRecording,
  onGoImport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const counts = useMemo(() => {
    const completed = meetings.filter((m) => m.status === 'completed').length;
    const pending = meetings.filter((m) => m.status === 'pending').length;
    return {
      all: meetings.length,
      completed,
      pending,
    };
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return meetings.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        m.title,
        m.headlineConclusion,
        m.executiveSummary,
        ...m.attendees,
        ...m.conclusions.map((c) => `${c.title} ${c.detail}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [meetings, searchQuery, statusFilter]);

  return (
    <div className="max-w-[960px] mx-auto flex flex-col gap-gutter-xl">
      {/* Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-lg pb-gutter-lg border-b border-light-outline-variant">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            历史纪要
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            共 {meetings.length} 篇本地会议记录 · 优先展示核心结论与拍板事项
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onGoImport}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              upload_file
            </span>
            <span className="font-label text-label-lg">导入音视频</span>
          </button>

          <button
            type="button"
            onClick={onStartRecording}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              mic
            </span>
            <span className="font-label text-label-lg">开始录音</span>
          </button>
        </div>
      </header>

      {/* Search & Filter Toolbar */}
      <section
        aria-label="检索与筛选"
        className="flex flex-wrap items-center justify-between gap-gutter-md"
      >
        <div className="w-full max-w-md">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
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
              id="search-input-01"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="搜索会议纪要"
              placeholder="搜索会议标题、结论或参会人..."
              className="w-full bg-transparent border-0 p-0 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:ring-0 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="清空搜索"
                className="ml-gutter-sm text-light-on-surface-variant hover:text-light-on-surface font-mono text-mono-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                清除
              </button>
            ) : (
              <button
                type="button"
                onClick={() => searchInputRef.current?.focus()}
                aria-label="聚焦搜索框"
                className="ml-gutter-sm text-light-on-surface-variant hover:text-light-on-surface font-mono text-mono-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ctrl+K
              </button>
            )}
          </form>
        </div>

        <div className="flex items-center gap-gutter-xs" role="group" aria-label="状态筛选">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-light-surface-container-highest text-light-on-surface'
                : 'text-light-on-surface-variant hover:bg-light-surface-container'
            }`}
          >
            全部 ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('completed')}
            className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === 'completed'
                ? 'bg-light-surface-container-highest text-light-on-surface'
                : 'text-light-on-surface-variant hover:bg-light-surface-container'
            }`}
          >
            已完成 ({counts.completed})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === 'pending'
                ? 'bg-light-surface-container-highest text-light-on-surface'
                : 'text-light-on-surface-variant hover:bg-light-surface-container'
            }`}
          >
            待确认 ({counts.pending})
          </button>
        </div>
      </section>

      {/* Meeting Minutes List */}
      <section aria-label="会议纪要列表" className="flex flex-col gap-gutter-md">
        {filteredMeetings.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-section flex flex-col items-center justify-center text-center gap-gutter-md">
            <span
              className="material-symbols-outlined text-[28px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              search_off
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-light-on-surface">
                未找到匹配的会议纪要
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                请尝试更换搜索关键词或重置状态筛选条件。
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
              className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-label text-label-lg cursor-pointer"
            >
              重置筛选条件
            </button>
          </div>
        ) : (
          filteredMeetings.map((meeting) => {
            const pendingCount = meeting.todos.filter((t) => !t.done).length;
            const totalTodos = meeting.todos.length;
            const rightFooterText =
              meeting.status === 'pending'
                ? `${meeting.conclusions.length} 项结论 · ${
                    meeting.risks.length || pendingCount
                  } 项待确认 →`
                : `${meeting.conclusions.length} 项结论 · ${totalTodos} 项待办 →`;

            return (
              <button
                key={meeting.id}
                type="button"
                onClick={() => onSelectMeeting(meeting.id)}
                className="w-full text-left bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded p-gutter-xl flex flex-col gap-gutter-sm transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary cursor-pointer"
              >
                <header className="w-full flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-md">
                    <h2 className="font-title text-title-md text-light-on-surface">
                      {meeting.title}
                    </h2>
                    {meeting.status === 'completed' ? (
                      <span
                        role="status"
                        className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-success-container text-on-success-container"
                      >
                        <span className="font-label text-label-sm">已完成</span>
                      </span>
                    ) : (
                      <span
                        role="status"
                        className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-accent-container text-on-accent-container"
                      >
                        <span className="font-label text-label-sm">待确认</span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-gutter-lg font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    <span>{meeting.dateTime}</span>
                    <span>{meeting.duration}</span>
                  </div>
                </header>

                <div>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    {meeting.headlineConclusion}
                  </p>
                </div>

                <footer className="w-full flex items-center justify-between pt-gutter-xs text-light-on-surface-variant">
                  <span className="font-label text-label-sm">
                    参会人：{meeting.attendees.join('、')}
                  </span>
                  <span className="font-label text-label-sm text-light-primary whitespace-nowrap">
                    {rightFooterText}
                  </span>
                </footer>
              </button>
            );
          })
        )}
      </section>
    </div>
  );
};
