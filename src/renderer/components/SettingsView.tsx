import React, { useCallback, useEffect, useState } from 'react';
import { AppSettings, ModelAccuracy } from '../types/meeting';
import { CredentialsSection } from './CredentialsSection';

interface SettingsViewProps {
  settings: AppSettings;
  onBack: () => void;
  onSaveSettings: (next: AppSettings) => void;
}

const MODEL_OPTIONS: Array<{
  id: ModelAccuracy;
  name: string;
  size: string;
  desc: string;
}> = [
  {
    id: 'lite',
    name: '轻量快速',
    size: '480 MB',
    desc: '低内存占用，适合轻薄本实时录音。',
  },
  {
    id: 'balanced',
    name: '均衡推荐',
    size: '1.2 GB',
    desc: '兼顾响应速度与专业术语识别准确率。',
  },
  {
    id: 'high',
    name: '高精离线',
    size: '2.8 GB',
    desc: '多人重叠发言与口音识别更稳，建议 16GB 内存。',
  },
];

const DIRECTORY_PRESETS = [
  'C:\\Users\\Administrator\\Documents\\MeetingDesk\\',
  'D:\\Workspace\\MeetingMinutes\\',
  '~/Documents/MeetingDesk/',
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onBack,
  onSaveSettings,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [editingDir, setEditingDir] = useState(false);

  const handleCycleDirectory = () => {
    setEditingDir((prev) => !prev);
  };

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

        <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              应用设置
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              配置本地离线转写模型、声源采集设备、存储路径与默认导出格式。
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSaveSettings(draft)}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-label text-label-lg">保存设置</span>
          </button>
        </div>
      </header>

      {/* Section 0: 云服务凭据（BYOK） */}
      <CredentialsSection />

      {/* Section 1: Local Model Accuracy */}
      <section
        aria-label="本地转写模型精度"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md"
      >
        <header className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-light-on-surface">
            本地转写模型精度
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            模型完全运行在本地 CPU / GPU，断网环境也可正常识别中英文混合对话。
          </p>
        </header>

        <div
          role="radiogroup"
          aria-label="本地转写模型精度"
          className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch"
        >
          {MODEL_OPTIONS.map((opt) => {
            const active = draft.modelAccuracy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setDraft({ ...draft, modelAccuracy: opt.id })}
                className={`h-full text-left rounded p-gutter-lg flex flex-col gap-gutter-xs transition-colors duration-state-change ease-state-change cursor-pointer ${
                  active
                    ? 'bg-light-surface-container-lowest border-2 border-light-primary'
                    : 'bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-2">
                  <span
                    className={`font-title text-title-md ${
                      active ? 'text-light-primary' : 'text-light-on-surface'
                    }`}
                  >
                    {opt.name}
                  </span>
                  <span
                    className={`font-mono text-mono-sm tabular-nums ${
                      active ? 'text-light-primary' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {opt.size}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2: Audio Input & System Sound */}
      <section
        aria-label="默认声源设备"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <h2 className="font-title text-title-md text-light-on-surface">
          声源与采集设备
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="mic-select"
              className="font-label text-label-lg text-light-on-surface"
            >
              默认麦克风
            </label>
            <select
              id="mic-select"
              value={draft.microphoneDevice}
              onChange={(e) =>
                setDraft({ ...draft, microphoneDevice: e.target.value })
              }
            >
              <option>系统默认麦克风 (Realtek Audio)</option>
              <option>外接 USB 会议全向麦 (Jabra Speak)</option>
              <option>蓝牙耳机免提输入</option>
            </select>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="sys-audio-select"
              className="font-label text-label-lg text-light-on-surface"
            >
              系统声源（远程会议对方声音）
            </label>
            <select
              id="sys-audio-select"
              value={draft.systemAudioDevice}
              onChange={(e) =>
                setDraft({ ...draft, systemAudioDevice: e.target.value })
              }
            >
              <option>自动捕获当前播放设备（WASAPI Loopback）</option>
              <option>扬声器 (Realtek High Definition)</option>
              <option>仅录制麦克风（不采集系统声音）</option>
            </select>
          </div>
        </div>

        <label className="flex items-center justify-between gap-gutter-md pt-gutter-md border-t border-light-outline-variant cursor-pointer">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-light-on-surface">
              自动区分发言人声纹
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              在转写逐字稿中自动标注「发言人 A / B / C」并支持后续重命名。
            </span>
          </div>
          <input
            type="checkbox"
            checked={draft.speakerDiarization}
            onChange={(e) =>
              setDraft({ ...draft, speakerDiarization: e.target.checked })
            }
            aria-label="自动区分发言人声纹"
            className="w-4 h-4 rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary shrink-0 cursor-pointer"
          />
        </label>
      </section>

      {/* Section 3: Storage Directory & Default Export Format */}
      <section
        aria-label="存储与导出设置"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <h2 className="font-title text-title-md text-light-on-surface">
          存储目录与默认导出
        </h2>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="storage-path"
            className="font-label text-label-lg text-light-on-surface"
          >
            本地录音与纪要存储目录
          </label>
          <div className="flex items-center gap-gutter-sm">
            <input
              id="storage-path"
              type="text"
              readOnly={!editingDir}
              value={draft.storagePath}
              onChange={(e) =>
                setDraft({ ...draft, storagePath: e.target.value })
              }
              className={`flex-1 font-mono text-mono-sm ${
                editingDir
                  ? 'bg-light-surface-container-lowest'
                  : 'bg-light-surface-container-low'
              }`}
            />
            <button
              type="button"
              onClick={handleCycleDirectory}
              className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-label text-label-lg">
                {editingDir ? '确定路径' : '更改目录'}
              </span>
            </button>
          </div>
          {editingDir && (
            <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                常用目录：
              </span>
              {DIRECTORY_PRESETS.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDraft({ ...draft, storagePath: dir })}
                  className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-mono text-[11px] text-light-on-surface-variant cursor-pointer"
                >
                  {dir}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-md border-t border-light-outline-variant">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-light-on-surface">
              默认导出文件格式
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              点击详情页「导出」时默认生成的文档格式。
            </span>
          </div>

          <div
            className="flex items-center gap-gutter-sm"
            role="radiogroup"
            aria-label="默认导出文件格式"
          >
            <label
              className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm cursor-pointer ${
                draft.defaultExportFormat === 'md'
                  ? 'border-2 border-light-primary bg-light-surface-container-lowest'
                  : 'border border-light-outline-variant bg-light-surface-container-low'
              }`}
            >
              <input
                type="radio"
                name="export-format"
                checked={draft.defaultExportFormat === 'md'}
                onChange={() =>
                  setDraft({ ...draft, defaultExportFormat: 'md' })
                }
                className="text-light-primary focus:ring-light-primary"
              />
              <span
                className={`font-mono text-mono-sm ${
                  draft.defaultExportFormat === 'md'
                    ? 'text-light-primary'
                    : 'text-light-on-surface'
                }`}
              >
                Markdown (.md)
              </span>
            </label>

            <label
              className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm cursor-pointer ${
                draft.defaultExportFormat === 'docx'
                  ? 'border-2 border-light-primary bg-light-surface-container-lowest'
                  : 'border border-light-outline-variant bg-light-surface-container-low'
              }`}
            >
              <input
                type="radio"
                name="export-format"
                checked={draft.defaultExportFormat === 'docx'}
                onChange={() =>
                  setDraft({ ...draft, defaultExportFormat: 'docx' })
                }
                className="text-light-primary focus:ring-light-primary"
              />
              <span
                className={`font-mono text-mono-sm ${
                  draft.defaultExportFormat === 'docx'
                    ? 'text-light-primary'
                    : 'text-light-on-surface'
                }`}
              >
                Word (.docx)
              </span>
            </label>
          </div>
        </div>
      </section>
    </div>
  );
};
