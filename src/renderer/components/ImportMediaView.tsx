import React, { useRef, useState } from 'react';
import { ImportFocusMode, ImportTask } from '../types/meeting';

interface ImportMediaViewProps {
  tasks: ImportTask[];
  onImportFiles: (files: FileList, focusMode: ImportFocusMode) => void;
  onViewMeeting: (meetingId: string) => void;
}

const FOCUS_MODES: Array<{
  id: ImportFocusMode;
  title: string;
  desc: string;
}> = [
  {
    id: 'summary',
    title: '结构化摘要与结论',
    desc: '提炼核心拍板结论、风险项与行动负责人，适合评审与周会。',
  },
  {
    id: 'architecture',
    title: '技术方案与接口边界',
    desc: '聚焦架构选型、性能指标、依赖方与排期里程碑。',
  },
  {
    id: 'todos',
    title: '精简待办清单',
    desc: '跳过背景铺垫，直接输出可勾选的 Todo 列表。',
  },
];

export const ImportMediaView: React.FC<ImportMediaViewProps> = ({
  tasks,
  onImportFiles,
  onViewMeeting,
}) => {
  const [selectedFocus, setSelectedFocus] = useState<ImportFocusMode>('summary');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onImportFiles(files, selectedFocus);
  };

  return (
    <div className="max-w-[920px] mx-auto flex flex-col gap-gutter-xl">
      <header className="flex flex-col gap-gutter-xs pb-gutter-lg border-b border-light-outline-variant">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          导入音视频生成纪要
        </h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          本地离线解析会议录屏或录音文件，自动区分发言人并提炼结构化结论。
        </p>
      </header>

      {/* Dropzone */}
      <section aria-label="上传音视频文件">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".mp3,.wav,.m4a,.mp4,.mkv,audio/*,video/*"
          className="hidden"
          onChange={(e) => {
            handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFilesSelected(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`bg-light-surface-container-lowest border-2 border-dashed rounded p-section flex flex-col items-center justify-center gap-gutter-md text-center transition-colors duration-state-change ease-state-change cursor-pointer ${
            isDragging
              ? 'border-light-primary bg-light-surface-container-low'
              : 'border-light-outline-variant hover:border-light-primary'
          }`}
        >
          <div className="w-12 h-12 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-primary">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              audio_file
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-title text-title-md text-light-on-surface">
              拖拽音视频文件到此处，或点击选择本地文件
            </p>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              支持 MP3 / WAV / M4A / MP4 / MKV · 单文件最大 2GB
            </p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-label text-label-lg">选择本地文件</span>
          </button>
        </div>
      </section>

      {/* Output Template Selection */}
      <section aria-label="纪要提炼模板" className="flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-md text-light-on-surface">提炼侧重点</h2>
        <div
          role="radiogroup"
          aria-label="提炼侧重点"
          className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch"
        >
          {FOCUS_MODES.map((mode) => {
            const active = selectedFocus === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedFocus(mode.id)}
                className={`h-full text-left rounded p-gutter-lg flex flex-col gap-gutter-xs transition-colors duration-state-change ease-state-change cursor-pointer ${
                  active
                    ? 'bg-light-surface-container-lowest border-2 border-light-primary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-2">
                  <span
                    className={`font-title text-title-md ${
                      active ? 'text-light-primary' : 'text-light-on-surface'
                    }`}
                  >
                    {mode.title}
                  </span>
                  {active && (
                    <span
                      className="material-symbols-outlined text-[18px] text-light-primary"
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                  )}
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                  {mode.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Import Queue */}
      <section aria-label="解析任务队列" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-md text-light-on-surface">当前任务</h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {tasks.length} 个文件
          </span>
        </div>

        <div className="flex flex-col gap-gutter-md">
          {tasks.map((task) =>
            task.status === 'completed' ? (
              <article
                key={task.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-lg"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-10 h-10 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-primary shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {task.mediaType === 'video' ? 'videocam' : 'mic'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <h3 className="font-title text-title-md text-light-on-surface truncate">
                        {task.fileName}
                      </h3>
                      <span
                        role="status"
                        className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm bg-success-container text-on-success-container"
                      >
                        <span className="font-label text-label-sm">转写完成</span>
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {task.sizeText} · 时长 {task.durationText} · 识别 {task.speakerCount} 位发言人
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => task.meetingId && onViewMeeting(task.meetingId)}
                    className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span className="font-label text-label-lg">查看纪要</span>
                  </button>
                </div>
              </article>
            ) : (
              <article
                key={task.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-md min-w-0">
                    <div className="w-10 h-10 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant shrink-0">
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {task.mediaType === 'video' ? 'videocam' : 'mic'}
                      </span>
                    </div>
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <h3 className="font-title text-title-md text-light-on-surface truncate">
                          {task.fileName}
                        </h3>
                        <span
                          role="status"
                          className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm bg-accent-container text-on-accent-container"
                        >
                          <span className="font-label text-label-sm tabular-nums">
                            提炼中 {task.progress}%
                          </span>
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {task.sizeText} · 时长 {task.durationText} · 正在提取核心结论
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                    预计剩余 {task.remainingSeconds}s
                  </span>
                </div>
                <div className="w-full h-1.5 bg-light-surface-container-high rounded-full overflow-hidden">
                  <div
                    style={{ width: `${task.progress}%` }}
                    className="h-full bg-light-primary rounded-full transition-all duration-300"
                  />
                </div>
              </article>
            )
          )}
        </div>
      </section>
    </div>
  );
};
