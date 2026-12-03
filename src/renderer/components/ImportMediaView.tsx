import React, { useState } from 'react';
import type {
  ErrorCode,
  FocusMode,
  JobSnapshot,
  Provider,
  SelectionItem,
} from '../../shared/jobs';
import { api } from '../api';
import { errorMessage } from '../utils/errorMessages';
import { ImportQueue } from './ImportQueue';
import { PendingSelectionCard } from './PendingSelectionCard';

interface ImportMediaViewProps {
  jobs: JobSnapshot[];
  jobsError: string | null;
  onOpenMeeting: (meetingId: string) => void;
  onRefreshJobs: () => void | Promise<void>;
  onNotify: (message: string) => void;
  onGoSettings: () => void;
}

const FOCUS_MODES: Array<{ id: FocusMode; title: string; desc: string }> = [
  {
    id: 'summary',
    title: '结构化摘要与结论',
    desc: '提炼核心结论、决定、风险与行动负责人，适合评审与周会。',
  },
  {
    id: 'architecture',
    title: '技术方案与接口边界',
    desc: '聚焦架构选型、性能指标、依赖方与排期里程碑。',
  },
  {
    id: 'todos',
    title: '精简待办清单',
    desc: '跳过背景铺垫，直接输出可勾选的待办列表。',
  },
];

const MAX_BATCH_FILES = 10;

export const ImportMediaView: React.FC<ImportMediaViewProps> = ({
  jobs,
  jobsError,
  onOpenMeeting,
  onRefreshJobs,
  onNotify,
  onGoSettings,
}) => {
  const [selectedFocus, setSelectedFocus] = useState<FocusMode>('summary');
  const [selection, setSelection] = useState<SelectionItem[]>([]);
  const [consent, setConsent] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [itemErrors, setItemErrors] = useState<
    Record<string, { code: ErrorCode; provider?: Provider }>
  >({});

  const validItems = selection.filter((item) => 'selectionId' in item);
  const rejectedItems = selection.filter((item) => !('selectionId' in item));

  const applySelection = (items: SelectionItem[]) => {
    if (items.length === 0) return; // 取消选择保留上一批
    setSelection(items);
    setItemErrors({});
    setSubmitError(null);
    setConsent(false);
  };

  const handleSelectFiles = async () => {
    if (selecting || submitting) return;
    setSelecting(true);
    setBatchError(null);
    try {
      const result = await api.jobs.selectFiles();
      if (result.batchError) {
        setBatchError(errorMessage(result.batchError));
        return;
      }
      applySelection(result.items);
    } catch {
      setBatchError('无法打开本地文件选择器，请重试');
    } finally {
      setSelecting(false);
    }
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (selecting || submitting) return;
    const files = Array.from(event.dataTransfer.files);
    if (files.length === 0) return;
    if (files.length > MAX_BATCH_FILES) {
      setBatchError('一批最多 10 个文件，请重新选择');
      return;
    }
    setSelecting(true);
    setBatchError(null);
    try {
      const result = await api.jobs.selectDroppedFiles(files);
      if (result.batchError) {
        setBatchError(errorMessage(result.batchError));
        return;
      }
      applySelection(result.items);
    } catch {
      setBatchError('无法读取拖入的录音，请重试');
    } finally {
      setSelecting(false);
    }
  };

  const handleSubmit = async () => {
    if (selecting || submitting || validItems.length === 0 || !consent) return;
    const selectionIds = validItems.map((item) => ('selectionId' in item ? item.selectionId : ''));
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await api.jobs.submit({ selectionIds, focus: selectedFocus, consent: true });
      if (!result.ok) {
        setSubmitError(errorMessage(result.code, result.provider));
        return;
      }

      const succeeded = new Set<string>();
      const nextErrors: Record<string, { code: ErrorCode; provider?: Provider }> = {};
      for (const item of result.data) {
        if (item.jobId) {
          succeeded.add(item.selectionId);
        } else if (item.code) {
          nextErrors[item.selectionId] = { code: item.code, provider: item.provider };
        }
      }
      setItemErrors(nextErrors);
      // 提交成功项移出待提交列表，失败项保留供用户处理
      setSelection((prev) =>
        prev.filter((item) => !('selectionId' in item) || !succeeded.has(item.selectionId))
      );

      const failed = Object.values(nextErrors);
      if (succeeded.size > 0) {
        onNotify(`已将 ${succeeded.size} 个文件加入处理队列`);
      }
      const missingKey = failed.some((error) => error.code === 'MISSING_KEY');
      if (missingKey) {
        const provider = failed.find((error) => error.code === 'MISSING_KEY')?.provider;
        setSubmitError(errorMessage('MISSING_KEY', provider));
      } else if (failed.length > 0) {
        setSubmitError(`有 ${failed.length} 个文件未能提交，请查看下方原因`);
      }
      await onRefreshJobs();
    } catch {
      setSubmitError('提交结果未能确认，请先刷新任务队列');
      await onRefreshJobs();
    } finally {
      setSubmitting(false);
      setConsent(false);
    }
  };

  const missingKeyProvider = Object.values(itemErrors).find(
    (error) => error.code === 'MISSING_KEY'
  )?.provider;

  return (
    <div className="max-w-[920px] mx-auto flex flex-col gap-gutter-xl">
      <header className="flex flex-col gap-gutter-xs pb-gutter-lg border-b border-light-outline-variant">
        <h1 className="font-headline text-headline-lg text-light-on-surface">导入录音生成纪要</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          录音发送到 ElevenLabs 转写为逐字稿，逐字稿再发送到华贝生成结构化纪要。
          费用由你配置的云服务账户承担。
        </p>
      </header>

      {/* Dropzone */}
      <section aria-label="选择录音文件">
        <div
          role="button"
          tabIndex={0}
          aria-disabled={selecting}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              void handleSelectFiles();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => void handleDrop(event)}
          onClick={() => void handleSelectFiles()}
          className={`bg-light-surface-container-lowest border-2 border-dashed rounded p-section flex flex-col items-center justify-center gap-gutter-md text-center transition-colors duration-state-change ease-state-change cursor-pointer ${
            isDragging
              ? 'border-light-primary bg-light-surface-container-low'
              : 'border-light-outline-variant hover:border-light-primary'
          } ${selecting ? 'opacity-60 cursor-wait' : ''}`}
        >
          <div className="w-12 h-12 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-primary">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              audio_file
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-title text-title-md text-light-on-surface">
              {selecting ? '正在校验文件...' : '拖拽录音到此处，或点击选择本地文件'}
            </p>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              MP3 / WAV · 单文件最大 128 MiB · 时长 60 分钟以内 · 一批最多 10 个
            </p>
          </div>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void handleSelectFiles();
            }}
            disabled={selecting || submitting}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-label text-label-lg">选择本地文件</span>
          </button>
        </div>
        {batchError && (
          <p role="alert" className="mt-gutter-sm font-label text-label-lg text-light-error">
            {batchError}
          </p>
        )}
      </section>

      {/* Focus selection */}
      <section aria-label="提炼侧重点" className="flex flex-col gap-gutter-md">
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
                onClick={() => {
                  setSelectedFocus(mode.id);
                  setConsent(false);
                }}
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

      {(selection.length > 0 || submitError || missingKeyProvider) && (
        <PendingSelectionCard
          selection={selection}
          validCount={validItems.length}
          rejectedCount={rejectedItems.length}
          itemErrors={itemErrors}
          submitError={submitError}
          missingKeyProvider={missingKeyProvider}
          consent={consent}
          submitting={submitting || selecting}
          onConsentChange={setConsent}
          onSubmit={() => void handleSubmit()}
          onGoSettings={onGoSettings}
        />
      )}

      {jobsError && (
        <div role="alert" className="font-label text-label-lg text-light-error">
          {jobsError}
          <button type="button" onClick={() => void onRefreshJobs()} className="ml-3 underline">
            刷新任务
          </button>
        </div>
      )}
      <ImportQueue
        jobs={jobs}
        onOpenMeeting={onOpenMeeting}
        onJobsChanged={onRefreshJobs}
        onNotify={onNotify}
        onGoSettings={onGoSettings}
      />
    </div>
  );
};
