import React from 'react';
import { CredentialsSection } from './CredentialsSection';

interface SettingsViewProps {
  onBack: () => void;
}

/** 应用设置：首版只保留两家云服务凭据与云处理说明。 */
export const SettingsView: React.FC<SettingsViewProps> = ({ onBack }) => {
  return (
    <div className="max-w-[840px] mx-auto flex flex-col gap-gutter-xl">
      <header className="flex flex-col gap-gutter-md pb-gutter-lg border-b border-light-outline-variant">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-gutter-xs text-light-on-surface-variant hover:text-light-primary font-label text-label-lg transition-colors duration-state-change ease-state-change w-fit cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>返回历史纪要</span>
        </button>

        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">应用设置</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            配置两家云服务的 API 密钥，并了解录音与逐字稿的处理方式。
          </p>
        </div>
      </header>

      <CredentialsSection />

      <section
        aria-label="云处理说明"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md"
      >
        <h2 className="font-title text-title-md text-light-on-surface">云处理与数据说明</h2>
        <ul className="flex flex-col gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
          <li className="flex gap-gutter-sm">
            <span className="text-light-primary shrink-0">•</span>
            <span>
              录音文件发送到 ElevenLabs 转写为逐字稿；逐字稿与处理重点发送到华贝生成纪要。
              两家服务可能按其条款保留数据。
            </span>
          </li>
          <li className="flex gap-gutter-sm">
            <span className="text-light-primary shrink-0">•</span>
            <span>
              转写完成后，应用会尝试删除 ElevenLabs 中已知的转写记录，并记录清理结果；
              该操作不代表供应商侧的其他日志或原始音频已被删除。
            </span>
          </li>
          <li className="flex gap-gutter-sm">
            <span className="text-light-primary shrink-0">•</span>
            <span>
              调用费用由你的服务账户承担。取消或网络中断时，请求可能已被受理并计费，
              界面会显示「可能已计费」，重试前需要重新确认。
            </span>
          </li>
          <li className="flex gap-gutter-sm">
            <span className="text-light-primary shrink-0">•</span>
            <span>
              会议纪要、逐字稿和行动项勾选保存在本机。删除会议只删除应用管理的本地记录，
              不会删除云服务中的数据，也不会删除你导出的文件。
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
};
