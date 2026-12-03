import React from 'react';
import { formatHMS } from './LiveRecordingView';

interface FloatingWidgetProps {
  elapsedSeconds: number;
  isPaused: boolean;
  levels: number[];
  onBookmark: () => void;
  onTogglePause: () => void;
  onStopAndGenerate: () => void;
  onExpand: () => void;
}

export const FloatingWidget: React.FC<FloatingWidgetProps> = ({
  elapsedSeconds,
  isPaused,
  levels,
  onBookmark,
  onTogglePause,
  onStopAndGenerate,
  onExpand,
}) => {
  const miniBars = levels.slice(0, 6);

  return (
    <div
      role="region"
      aria-label="桌面轻量录音悬浮条"
      className="fixed bottom-5 right-5 z-40 w-[348px] max-w-[calc(100vw-32px)] bg-light-surface-container-lowest border border-light-outline-variant rounded px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md shadow-lg"
    >
      {/* Left: Recording Status + Timer + Compact Waveform */}
      <div className="flex items-center gap-gutter-md min-w-0">
        <div className="flex items-center gap-gutter-xs shrink-0">
          <span
            role="status"
            aria-label={isPaused ? '录音已暂停' : '正在录音'}
            className={`inline-block w-2.5 h-2.5 rounded-full ${
              isPaused ? 'bg-accent' : 'bg-light-error'
            }`}
          />
          <span className="font-mono text-mono-sm text-light-on-surface font-bold tabular-nums">
            {formatHMS(elapsedSeconds)}
          </span>
        </div>

        <div className="flex items-center gap-[3px] h-4 shrink-0" aria-hidden="true">
          {miniBars.map((lvl, idx) => {
            const h = isPaused ? 4 : Math.max(4, Math.round(lvl * 16));
            const active = !isPaused && lvl > 0.25;
            return (
              <span
                key={idx}
                style={{ height: `${h}px` }}
                className={`w-0.5 rounded-full transition-all duration-100 ${
                  active ? 'bg-light-primary' : 'bg-light-outline-variant'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Right: Pin Highlight, Pause, Stop, Expand */}
      <div className="flex items-center gap-gutter-xs shrink-0">
        <button
          type="button"
          onClick={onBookmark}
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-accent-container text-on-accent-container hover:opacity-90 transition-opacity duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
          title="一键标记当前发言为重点"
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            bookmark_add
          </span>
          <span className="font-label text-label-sm">标重点</span>
        </button>

        <button
          type="button"
          onClick={onTogglePause}
          aria-label={isPaused ? '继续录音' : '暂停录音'}
          className="inline-flex items-center justify-center w-7 h-7 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change ease-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            {isPaused ? 'play_arrow' : 'pause'}
          </span>
        </button>

        <button
          type="button"
          onClick={onStopAndGenerate}
          aria-label="结束录音并生成纪要"
          className="inline-flex items-center justify-center w-7 h-7 rounded-sm bg-light-error text-light-on-error hover:opacity-90 transition-opacity duration-state-change ease-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            stop
          </span>
        </button>

        <button
          type="button"
          onClick={onExpand}
          aria-label="展开主窗口"
          className="inline-flex items-center justify-center w-7 h-7 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors duration-state-change ease-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            open_in_full
          </span>
        </button>
      </div>
    </div>
  );
};
