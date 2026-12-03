import React, { useState } from 'react';
import type { JobSnapshot, JobStatus } from '../../shared/jobs';
import { formatDateTime } from '../../shared/format';
import { api } from '../api';
import { errorMessage } from '../utils/errorMessages';

interface ImportQueueProps {
  jobs: JobSnapshot[];
  onOpenMeeting: (meetingId: string) => void;
  onJobsChanged: () => void | Promise<void>;
  onNotify: (message: string) => void;
  onGoSettings: () => void;
}

const FOCUS_LABELS: Record<JobSnapshot['focus'], string> = {
  summary: '结构化摘要',
  architecture: '技术方案',
  todos: '待办清单',
};

const STATUS_META: Record<JobStatus, { label: string; tone: string; active: boolean }> = {
  queued: { label: '排队中', tone: 'bg-light-surface-container-highest text-light-on-surface-variant', active: true },
  transcribing: { label: '上传并转写', tone: 'bg-accent-container text-on-accent-container', active: true },
  summarizing: { label: '生成纪要', tone: 'bg-accent-container text-on-accent-container', active: true },
  saving: { label: '保存中', tone: 'bg-accent-container text-on-accent-container', active: true },
  completed: { label: '已完成', tone: 'bg-success-container text-on-success-container', active: false },
  failed: { label: '失败', tone: 'bg-light-error-container text-light-on-error-container', active: false },
  cancelled: { label: '已取消', tone: 'bg-light-surface-container-highest text-light-on-surface-variant', active: false },
  interrupted: { label: '已中断', tone: 'bg-light-surface-container-highest text-light-on-surface-variant', active: false },
};

const CANCELLABLE: JobStatus[] = ['queued', 'transcribing', 'summarizing'];
const RETRYABLE: JobStatus[] = ['failed', 'cancelled', 'interrupted'];

export const ImportQueue: React.FC<ImportQueueProps> = ({
  jobs,
  onOpenMeeting,
  onJobsChanged,
  onNotify,
  onGoSettings,
}) => {
  const [cancelBusyId, setCancelBusyId] = useState<string | null>(null);
  const [retryTargetId, setRetryTargetId] = useState<string | null>(null);
  const [retryConsent, setRetryConsent] = useState(false);
  const [retryBusy, setRetryBusy] = useState(false);
  const [needsReselect, setNeedsReselect] = useState(false);

  const openRetry = (job: JobSnapshot) => {
    setRetryTargetId(job.jobId);
    setRetryConsent(false);
    // 源文件缺失或已变更时需要先重新选择，避免一次无谓的重试请求
    setNeedsReselect(
      job.errorCode === 'SOURCE_UNAVAILABLE' || job.errorCode === 'INVALID_INPUT'
    );
  };

  const closeRetry = () => {
    setRetryTargetId(null);
    setRetryConsent(false);
    setRetryBusy(false);
    setNeedsReselect(false);
  };

  const handleCancel = async (job: JobSnapshot) => {
    setCancelBusyId(job.jobId);
    const result = await api.jobs.cancel({ jobId: job.jobId })
      .catch(() => ({ ok: false, code: 'STORAGE_ERROR' }) as const);
    setCancelBusyId(null);
    if (result.ok) {
      onNotify(`已取消「${job.fileName}」`);
    } else {
      onNotify(errorMessage(result.code));
    }
    await onJobsChanged();
  };

  const submitRetry = async (jobId: string, selectionId?: string) => {
    setRetryBusy(true);
    const result = await api.jobs.retry({
      jobId,
      consent: true,
      ...(selectionId ? { selectionId } : {}),
    }).catch(() => ({ ok: false, code: 'STORAGE_ERROR', provider: undefined }) as const);
    setRetryBusy(false);

    if (result.ok) {
      onNotify('已重新加入队列，请留意可能再次计费');
      closeRetry();
      await onJobsChanged();
      return;
    }
    if (result.code === 'SOURCE_UNAVAILABLE' || result.code === 'INVALID_INPUT') {
      setNeedsReselect(true);
      setRetryConsent(true);
      onNotify('请选择原录音的同一份文件');
      return;
    }
    if (result.code === 'MISSING_KEY') {
      onNotify(errorMessage('MISSING_KEY', result.provider));
      onGoSettings();
      return;
    }
    onNotify(errorMessage(result.code, result.provider));
  };

  const handleSelectRetryFile = async (jobId: string) => {
    setRetryBusy(true);
    try {
      const item = await api.jobs.selectRetryFile();
      if (!item) return;
      if ('code' in item) {
        onNotify(errorMessage(item.code));
        return;
      }
      await submitRetry(jobId, item.selectionId);
    } catch {
      onNotify('无法重新选择录音，请重试');
    } finally {
      setRetryBusy(false);
    }
  };

  if (jobs.length === 0) {
    return (
      <section aria-label="解析任务队列" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-md text-light-on-surface">当前任务</h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            0 个任务
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-dashed border-light-outline-variant rounded p-gutter-xl text-center">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            还没有任务。选择上方录音后，这里会显示真实处理进度。
          </p>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="解析任务队列" className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between">
        <h2 className="font-title text-title-md text-light-on-surface">当前任务</h2>
        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
          {jobs.length} 个任务
        </span>
      </div>

      <div className="flex flex-col gap-gutter-md">
        {jobs.map((job) => {
          const meta = STATUS_META[job.status];
          const retryOpen = retryTargetId === job.jobId;
          return (
            <article
              key={job.jobId}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-10 h-10 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {meta.active ? 'graphic_eq' : 'audio_file'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <h3 className="font-title text-title-md text-light-on-surface truncate">
                        {job.fileName}
                      </h3>
                      <span
                        role="status"
                        className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm ${meta.tone}`}
                      >
                        <span className="font-label text-label-sm">{meta.label}</span>
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {FOCUS_LABELS[job.focus]} · 创建于 {formatDateTime(job.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-sm">
                  {CANCELLABLE.includes(job.status) && (
                    <button
                      type="button"
                      onClick={() => void handleCancel(job)}
                      disabled={cancelBusyId === job.jobId}
                      className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span className="font-label text-label-lg">
                        {cancelBusyId === job.jobId ? '取消中...' : '取消任务'}
                      </span>
                    </button>
                  )}
                  {job.status === 'completed' && (
                    <button
                      type="button"
                      onClick={() => onOpenMeeting(job.meetingId)}
                      className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span className="font-label text-label-lg">查看纪要</span>
                    </button>
                  )}
                  {RETRYABLE.includes(job.status) && !retryOpen && (
                    <button
                      type="button"
                      onClick={() => openRetry(job)}
                      className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span className="font-label text-label-lg">重试</span>
                    </button>
                  )}
                </div>
              </div>

              {meta.active && (
                <div className="w-full h-1.5 bg-light-surface-container-high rounded-full overflow-hidden">
                  <div className="indeterminate-bar h-full bg-light-primary rounded-full" />
                </div>
              )}

              {job.status === 'failed' && job.errorCode && (
                <div className="flex flex-col gap-gutter-xs rounded-sm bg-light-error-container/50 px-gutter-md py-gutter-sm">
                  <span className="font-label text-label-lg text-light-on-error-container">
                    {errorMessage(job.errorCode, job.errorProvider)}
                  </span>
                  {job.mayHaveBeenCharged && (
                    <span className="font-label text-label-sm text-light-on-error-container">
                      该请求可能已被云端受理并计费；重试前请确认。
                    </span>
                  )}
                </div>
              )}

              {retryOpen && (
                <div className="flex flex-col gap-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-md">
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    重试会重新调用云端服务，可能再次产生费用。
                    {job.errorCode === 'SOURCE_UNAVAILABLE' || needsReselect
                      ? ' 需要重新选择原录音的同一份文件。'
                      : ''}
                  </p>
                  <label className="flex items-center gap-gutter-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={retryConsent}
                      onChange={(e) => setRetryConsent(e.target.checked)}
                      className="w-4 h-4 shrink-0 cursor-pointer"
                    />
                    <span className="font-label text-label-lg text-light-on-surface">
                      我确认继续重试，并承担可能产生的费用
                    </span>
                  </label>
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    {needsReselect ? (
                      <button
                        type="button"
                        onClick={() => void handleSelectRetryFile(job.jobId)}
                        disabled={!retryConsent || retryBusy}
                        className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span className="font-label text-label-lg">
                          {retryBusy ? '处理中...' : '选择原录音并重试'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void submitRetry(job.jobId)}
                        disabled={!retryConsent || retryBusy}
                        className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span className="font-label text-label-lg">
                          {retryBusy ? '处理中...' : '确认重试'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={closeRetry}
                      disabled={retryBusy}
                      className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span className="font-label text-label-lg">取消</span>
                    </button>
                  </div>
                </div>
              )}

              {job.status === 'completed' && (
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  完成于 {formatDateTime(job.updatedAt)}
                </span>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
