import React from 'react';

interface WelcomeViewProps {
  onStartRecording: () => void;
  onGoImport: () => void;
  onGoList?: () => void;
  hasMeetings: boolean;
}

export const WelcomeView: React.FC<WelcomeViewProps> = ({
  onStartRecording,
  onGoImport,
  onGoList,
  hasMeetings,
}) => {
  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center">
      <div className="w-full max-w-[680px] flex flex-col items-center text-center gap-gutter-xl">
        <div className="w-14 h-14 rounded bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center text-light-primary">
          <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
            graphic_eq
          </span>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
            欢迎使用简记 MeetingDesk
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant text-balance max-w-prose">
            所有录音与语音转写均在本地离线完成，无需上传云端。选择下方任意方式，开始沉淀你的第一篇结构化会议纪要。
          </p>
        </div>

        {/* Primary Onboarding Actions */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch text-left">
          <button
            type="button"
            onClick={onStartRecording}
            className="h-full bg-light-surface-container-lowest border-2 border-light-primary rounded p-gutter-xl flex flex-col justify-between gap-gutter-md hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change cursor-pointer text-left"
          >
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span
                  className="material-symbols-outlined text-[22px] text-light-primary"
                  aria-hidden="true"
                >
                  mic
                </span>
                <span className="font-mono text-mono-sm text-light-primary">推荐</span>
              </div>
              <h2 className="font-title text-title-md text-light-on-surface">开始实时录音</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                同步采集麦克风与系统会议声音，实时生成带时间戳的逐字稿。
              </p>
            </div>
            <span className="font-label text-label-lg text-light-primary">立即开始 →</span>
          </button>

          <button
            type="button"
            onClick={onGoImport}
            className="h-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded p-gutter-xl flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ease-state-change cursor-pointer text-left"
          >
            <div className="flex flex-col gap-gutter-xs">
              <span
                className="material-symbols-outlined text-[22px] text-light-on-surface-variant"
                aria-hidden="true"
              >
                upload_file
              </span>
              <h2 className="font-title text-title-md text-light-on-surface">
                导入本地音视频
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                拖入 MP3、WAV 或 MP4 会议录屏，快速提炼核心结论与行动项。
              </p>
            </div>
            <span className="font-label text-label-lg text-light-on-surface">选择文件 →</span>
          </button>
        </div>

        {/* 3-Step Workflow Summary */}
        <div className="w-full bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-xl py-gutter-lg grid grid-cols-1 sm:grid-cols-3 gap-gutter-lg text-left">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-light-primary">01 采集声源</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              支持在线会议内录或本地文件
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-light-primary">02 离线转写</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              自动区分发言人与中英术语
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-light-primary">03 结论导出</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              一键复制或导出 Markdown
            </span>
          </div>
        </div>

        {hasMeetings && onGoList && (
          <button
            type="button"
            onClick={onGoList}
            className="inline-flex items-center gap-gutter-xs text-light-on-surface-variant hover:text-light-primary font-label text-label-lg transition-colors duration-state-change ease-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>返回历史纪要列表</span>
          </button>
        )}
      </div>
    </div>
  );
};
