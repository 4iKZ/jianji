import React, { useState } from 'react';
import { TranscriptLine } from '../types/meeting';

interface LiveRecordingViewProps {
  title: string;
  onTitleChange: (title: string) => void;
  isRecording: boolean;
  isPaused: boolean;
  elapsedSeconds: number;
  levels: number[];
  decibels: number;
  micActive: boolean;
  speakerDiarization: boolean;
  takeaways: string[];
  transcript: TranscriptLine[];
  onTogglePause: () => void;
  onStartOrResume: () => void;
  onStopAndGenerate: () => void;
  onOpenFloating: () => void;
  onBookmarkHighlight: (customText?: string) => void;
  onToggleMicCapture: () => void;
}

export function formatHMS(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600)
    .toString()
    .padStart(2, '0');
  const mins = Math.floor((totalSeconds % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const secs = (totalSeconds % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export const LiveRecordingView: React.FC<LiveRecordingViewProps> = ({
  title,
  onTitleChange,
  isRecording,
  isPaused,
  elapsedSeconds,
  levels,
  decibels,
  micActive,
  speakerDiarization,
  takeaways,
  transcript,
  onTogglePause,
  onStartOrResume,
  onStopAndGenerate,
  onOpenFloating,
  onBookmarkHighlight,
  onToggleMicCapture,
}) => {
  const [quickNote, setQuickNote] = useState('');

  const uniqueSpeakers = new Set(transcript.map((t) => t.speaker)).size;

  const handleAddHighlight = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickNote.trim()) {
      onBookmarkHighlight();
      return;
    }
    onBookmarkHighlight(quickNote.trim());
    setQuickNote('');
  };

  return (
    <div className="max-w-[920px] mx-auto flex flex-col gap-gutter-xl">
      {/* Recording Control Header */}
      <header className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md flex-1 min-w-[260px]">
            {isRecording ? (
              isPaused ? (
                <span
                  role="status"
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-accent-container text-on-accent-container shrink-0"
                >
                  <span className="w-2 h-2 rounded-full bg-accent" />
                  <span className="font-label text-label-sm">已暂停</span>
                </span>
              ) : (
                <span
                  role="status"
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-error-container text-light-on-error-container shrink-0"
                >
                  <span className="w-2 h-2 rounded-full bg-light-error" />
                  <span className="font-label text-label-sm">录音中</span>
                </span>
              )
            ) : (
              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-success-container text-on-success-container shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-success" />
                <span className="font-label text-label-sm">就绪</span>
              </span>
            )}

            <input
              type="text"
              aria-label="会议标题"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className="w-full bg-transparent border-0 border-b border-transparent focus:border-light-primary p-0 font-headline text-headline-md text-light-on-surface focus:ring-0"
            />
          </div>

          <div className="flex items-center gap-gutter-md">
            <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
              {formatHMS(elapsedSeconds)}
            </span>
          </div>
        </div>

        {/* Audio Source & Controls Strip */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-lg pt-gutter-md border-t border-light-outline-variant">
          <div className="flex flex-wrap items-center gap-gutter-lg">
            <button
              type="button"
              onClick={onToggleMicCapture}
              title="点击切换真实浏览器麦克风采集"
              className="flex items-center gap-gutter-xs text-light-on-surface-variant hover:text-light-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                volume_up
              </span>
              <span className="font-label text-label-sm">
                声源：{micActive ? '实时麦克风已连接' : '系统声音 + 麦克风'}
              </span>
            </button>
            <div className="flex items-center gap-gutter-xs text-light-on-surface-variant">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                translate
              </span>
              <span className="font-label text-label-sm">
                识别语言：中英混合{speakerDiarization ? ' · 声纹区分' : ''}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onOpenFloating}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
              title="切换至桌面轻量悬浮窗"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                picture_in_picture_alt
              </span>
              <span className="font-label text-label-lg">悬浮窗</span>
            </button>

            {isRecording ? (
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {isPaused ? 'play_arrow' : 'pause'}
                </span>
                <span className="font-label text-label-lg">
                  {isPaused ? '继续' : '暂停'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartOrResume}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  mic
                </span>
                <span className="font-label text-label-lg">开始录音</span>
              </button>
            )}

            <button
              type="button"
              onClick={onStopAndGenerate}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                stop_circle
              </span>
              <span className="font-label text-label-lg">结束并生成纪要</span>
            </button>
          </div>
        </div>

        {/* Architectural Audio Level Bars */}
        <div
          className="bg-light-surface-container-low rounded-sm px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md"
          aria-label="实时音频波形"
        >
          <div className="flex items-center gap-[4px] h-6 flex-1 overflow-hidden">
            {levels.map((level, idx) => {
              const heightPx = isPaused ? 6 : Math.max(6, Math.round(level * 24));
              const active = !isPaused && level > 0.28;
              return (
                <span
                  key={idx}
                  style={{ height: `${heightPx}px` }}
                  className={`w-1 rounded-full transition-all duration-100 ${
                    active ? 'bg-light-primary' : 'bg-light-outline-variant'
                  }`}
                />
              );
            })}
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
            {isPaused ? '-∞ dB' : `${decibels} dB`} · 采样率 48kHz
          </span>
        </div>
      </header>

      {/* Real-time Draft Key Takeaways */}
      <section
        aria-label="实时提炼要点"
        className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-light-on-surface flex items-center gap-gutter-xs">
            <span
              className="material-symbols-outlined text-[18px] text-light-primary"
              aria-hidden="true"
            >
              auto_awesome
            </span>
            <span>实时捕捉结论</span>
          </h2>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              随对话自动增量更新
            </span>
            <button
              type="button"
              onClick={() => onBookmarkHighlight()}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-accent-container text-on-accent-container hover:opacity-90 font-label text-label-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                bookmark_add
              </span>
              <span>标重点</span>
            </button>
          </div>
        </div>

        <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
          {takeaways.map((point, index) => (
            <li key={index} className="flex items-baseline gap-gutter-sm">
              <span className="font-mono text-mono-sm text-light-primary shrink-0 tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>

        <form onSubmit={handleAddHighlight} className="flex items-center gap-gutter-sm pt-gutter-xs">
          <input
            type="text"
            value={quickNote}
            onChange={(e) => setQuickNote(e.target.value)}
            placeholder="补充一条会议拍板要点，按回车加入实时结论..."
            className="flex-1 text-body-sm"
          />
          <button
            type="submit"
            className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary font-label text-label-sm text-light-on-surface whitespace-nowrap shrink-0 cursor-pointer"
          >
            记录要点
          </button>
        </form>
      </section>

      {/* Live Transcript Stream */}
      <section
        aria-label="实时转写逐字稿"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <header className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
          <h2 className="font-title text-title-md text-light-on-surface">实时转写流</h2>
          <span className="font-label text-label-sm text-light-on-surface-variant">
            已识别 {uniqueSpeakers} 位发言人
          </span>
        </header>

        <div className="flex flex-col gap-gutter-lg">
          {transcript.map((item, idx) => {
            const isLatest = idx === transcript.length - 1;
            return (
              <article
                key={item.id}
                className={
                  isLatest
                    ? 'flex gap-gutter-lg bg-light-surface-container-low p-gutter-md rounded-sm border border-light-outline-variant'
                    : 'flex gap-gutter-lg'
                }
              >
                <div className="w-24 shrink-0 flex flex-col">
                  <span
                    className={`font-label text-label-lg ${
                      isLatest ? 'text-light-primary' : 'text-light-on-surface'
                    }`}
                  >
                    {item.speaker}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {item.timestamp}
                  </span>
                </div>
                <p
                  className={`font-body text-body-md text-pretty flex-1 ${
                    isLatest
                      ? 'text-light-on-surface'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  {item.text}
                </p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
