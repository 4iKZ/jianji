import React from 'react';
import { ViewRoute } from '../types/meeting';

interface SidebarProps {
  currentView: ViewRoute;
  isRecordingActive: boolean;
  isRecordingPaused: boolean;
  recordingSeconds: number;
  modelName: string;
  onNavigate: (view: ViewRoute) => void;
}

function formatShortTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  isRecordingActive,
  isRecordingPaused,
  recordingSeconds,
  modelName,
  onNavigate,
}) => {
  const isListActive = currentView === 'list' || currentView === 'detail';

  const navItemClass = (active: boolean) =>
    active
      ? 'flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 w-full text-left cursor-pointer'
      : 'flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-sm text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface border border-transparent font-label text-label-lg transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 w-full text-left cursor-pointer';

  return (
    <>
      {/* Mobile Compact Header */}
      <header className="md:hidden sticky top-0 z-30 bg-light-surface-container-low border-b border-light-outline-variant px-gutter-lg py-gutter-sm flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => onNavigate('list')}
          className="flex items-center gap-gutter-sm text-left cursor-pointer"
        >
          <div className="w-7 h-7 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              graphic_eq
            </span>
          </div>
          <span className="font-title text-title-md text-light-on-surface whitespace-nowrap">
            简记 MeetingDesk
          </span>
        </button>

        <nav aria-label="移动端主导航" className="flex items-center gap-gutter-xs overflow-x-auto">
          <button
            type="button"
            onClick={() => onNavigate('list')}
            className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
              isListActive
                ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                : 'text-light-on-surface-variant'
            }`}
          >
            纪要
          </button>
          <button
            type="button"
            onClick={() => onNavigate('recording')}
            className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer ${
              currentView === 'recording'
                ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                : 'text-light-on-surface-variant'
            }`}
          >
            {isRecordingActive && (
              <span className="inline-block w-2 h-2 rounded-full bg-light-error" />
            )}
            <span>录音</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('import')}
            className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'import'
                ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                : 'text-light-on-surface-variant'
            }`}
          >
            导入
          </button>
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'templates'
                ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                : 'text-light-on-surface-variant'
            }`}
          >
            模板
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'settings'
                ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                : 'text-light-on-surface-variant'
            }`}
          >
            设置
          </button>
        </nav>
      </header>

      {/* Persistent Desktop Left Navigation Rail */}
      <aside className="hidden md:flex w-[220px] shrink-0 min-h-screen sticky top-0 h-screen bg-light-surface-container-low border-r border-light-outline-variant flex-col justify-between p-gutter-lg">
        <div className="flex flex-col gap-gutter-xl">
          <button
            type="button"
            onClick={() => onNavigate('list')}
            className="flex items-center gap-gutter-sm px-gutter-sm pt-gutter-xs text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-sm"
          >
            <div className="w-7 h-7 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                graphic_eq
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-light-on-surface leading-tight">
                简记
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant leading-tight">
                MeetingDesk
              </span>
            </div>
          </button>

          <div className="flex flex-col gap-gutter-lg">
            <nav aria-label="主导航" className="flex flex-col gap-gutter-xs">
              <button
                type="button"
                aria-current={isListActive ? 'page' : undefined}
                onClick={() => onNavigate('list')}
                className={navItemClass(isListActive)}
              >
                <span className="flex items-center gap-gutter-md">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    folder_open
                  </span>
                  <span>历史纪要</span>
                </span>
              </button>

              <button
                type="button"
                aria-current={currentView === 'recording' ? 'page' : undefined}
                onClick={() => onNavigate('recording')}
                className={navItemClass(currentView === 'recording')}
              >
                <span className="flex items-center gap-gutter-md">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    mic
                  </span>
                  <span>实时录音</span>
                </span>
                {isRecordingActive && (
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] tabular-nums text-light-error">
                      {formatShortTime(recordingSeconds)}
                    </span>
                    <span
                      role="status"
                      aria-label={isRecordingPaused ? '录音已暂停' : '录音进行中'}
                      className={`inline-block w-2 h-2 rounded-full ${
                        isRecordingPaused ? 'bg-accent' : 'bg-light-error'
                      }`}
                    />
                  </span>
                )}
              </button>

              <button
                type="button"
                aria-current={currentView === 'import' ? 'page' : undefined}
                onClick={() => onNavigate('import')}
                className={navItemClass(currentView === 'import')}
              >
                <span className="flex items-center gap-gutter-md">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    upload_file
                  </span>
                  <span>导入音视频</span>
                </span>
              </button>
            </nav>

            <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-xs">
              <button
                type="button"
                aria-current={currentView === 'templates' ? 'page' : undefined}
                onClick={() => onNavigate('templates')}
                className={navItemClass(currentView === 'templates')}
              >
                <span className="flex items-center gap-gutter-md">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    article
                  </span>
                  <span>纪要模板</span>
                </span>
              </button>

              <button
                type="button"
                aria-current={currentView === 'settings' ? 'page' : undefined}
                onClick={() => onNavigate('settings')}
                className={navItemClass(currentView === 'settings')}
              >
                <span className="flex items-center gap-gutter-md">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    settings
                  </span>
                  <span>应用设置</span>
                </span>
              </button>

              <button
                type="button"
                aria-current={currentView === 'welcome' ? 'page' : undefined}
                onClick={() => onNavigate('welcome')}
                className={navItemClass(currentView === 'welcome')}
              >
                <span className="flex items-center gap-gutter-md">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    waving_hand
                  </span>
                  <span>欢迎向导</span>
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-light-outline-variant pt-gutter-md px-gutter-sm flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs text-success">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              check_circle
            </span>
            <span className="font-label text-label-sm">本地转写引擎就绪</span>
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {modelName} · 桌面版
          </span>
        </div>
      </aside>
    </>
  );
};
