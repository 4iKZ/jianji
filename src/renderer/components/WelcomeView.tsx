import React from 'react';

interface WelcomeViewProps {
  onGoImport: () => void;
  onGoSettings: () => void;
}

/** 首次启动且没有本地纪要时的空状态。只展示首版真实支持的能力。 */
export const WelcomeView: React.FC<WelcomeViewProps> = ({ onGoImport, onGoSettings }) => {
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
            导入 MP3 / WAV 录音，录音会发送到 ElevenLabs 转写，逐字稿再发送到华贝生成结构化纪要。
            调用费用由你配置的云服务账户承担。
          </p>
        </div>

        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch text-left">
          <button
            type="button"
            onClick={onGoSettings}
            className="h-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded p-gutter-xl flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ease-state-change cursor-pointer text-left"
          >
            <div className="flex flex-col gap-gutter-xs">
              <span
                className="material-symbols-outlined text-[22px] text-light-on-surface-variant"
                aria-hidden="true"
              >
                key
              </span>
              <h2 className="font-title text-title-md text-light-on-surface">
                配置云服务密钥
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                分别保存 ElevenLabs 与华贝的 API 密钥，密钥经系统加密保存在本机。
              </p>
            </div>
            <span className="font-label text-label-lg text-light-on-surface">前往设置 →</span>
          </button>

          <button
            type="button"
            onClick={onGoImport}
            className="h-full bg-light-surface-container-lowest border-2 border-light-primary rounded p-gutter-xl flex flex-col justify-between gap-gutter-md hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change cursor-pointer text-left"
          >
            <div className="flex flex-col gap-gutter-xs">
              <span
                className="material-symbols-outlined text-[22px] text-light-primary"
                aria-hidden="true"
              >
                upload_file
              </span>
              <h2 className="font-title text-title-md text-light-on-surface">导入录音</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                支持 MP3 / WAV，单文件最大 128 MiB、60 分钟，一次最多 10 个文件。
              </p>
            </div>
            <span className="font-label text-label-lg text-light-primary">选择文件 →</span>
          </button>
        </div>

        <div className="w-full bg-light-surface-container-low border border-light-outline-variant rounded px-gutter-xl py-gutter-lg grid grid-cols-1 sm:grid-cols-3 gap-gutter-lg text-left">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-light-primary">01 导入录音</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              本地校验格式、大小与时长
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-light-primary">02 云端转写</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              逐字稿保留原语言与匿名说话人标签
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-light-primary">03 纪要导出</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              查看结构化纪要并导出 Markdown
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
