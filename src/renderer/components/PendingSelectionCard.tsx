import React from 'react';
import type { ErrorCode, Provider, SelectionItem } from '../../shared/jobs';
import { formatDurationMs, formatFileSize } from '../../shared/format';
import { errorMessage, providerName } from '../utils/errorMessages';

interface PendingSelectionCardProps {
  selection: SelectionItem[];
  validCount: number;
  rejectedCount: number;
  itemErrors: Record<string, { code: ErrorCode; provider?: Provider }>;
  submitError: string | null;
  missingKeyProvider?: Provider;
  consent: boolean;
  submitting: boolean;
  onConsentChange: (checked: boolean) => void;
  onSubmit: () => void;
  onGoSettings: () => void;
}

/** 待提交文件、云处理确认与提交按钮。 */
export const PendingSelectionCard: React.FC<PendingSelectionCardProps> = ({
  selection,
  validCount,
  rejectedCount,
  itemErrors,
  submitError,
  missingKeyProvider,
  consent,
  submitting,
  onConsentChange,
  onSubmit,
  onGoSettings,
}) => {
  return (
    <section
      aria-label="待提交文件"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md"
    >
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h2 className="font-title text-title-md text-light-on-surface">待提交文件</h2>
        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
          {validCount} 个可提交 · {rejectedCount} 个被拒绝
        </span>
      </header>

      <ul className="flex flex-col divide-y divide-light-outline-variant">
        {selection.map((item, index) => {
          if ('selectionId' in item) {
            const itemError = itemErrors[item.selectionId];
            return (
              <li
                key={item.selectionId}
                className="py-gutter-sm first:pt-0 last:pb-0 flex flex-col gap-gutter-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-title text-title-md text-light-on-surface truncate">
                    {item.fileName}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {formatFileSize(item.bytes)} · {formatDurationMs(item.durationMs)}
                  </span>
                </div>
                {itemError && (
                  <span className="font-label text-label-sm text-light-error">
                    {errorMessage(itemError.code, itemError.provider)}
                  </span>
                )}
              </li>
            );
          }
          return (
            <li
              key={`rejected-${item.fileName}-${index}`}
              className="py-gutter-sm first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-gutter-sm"
            >
              <span className="font-title text-title-md text-light-on-surface truncate">
                {item.fileName}
              </span>
              <span className="font-label text-label-sm text-light-error">
                {errorMessage(item.code)}
              </span>
            </li>
          );
        })}
      </ul>

      {submitError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-sm bg-light-error-container/50 px-gutter-md py-gutter-sm"
        >
          <span className="font-label text-label-lg text-light-on-error-container">
            {submitError}
          </span>
          {missingKeyProvider && (
            <button
              type="button"
              onClick={onGoSettings}
              className="font-label text-label-lg text-light-primary underline underline-offset-2 cursor-pointer"
            >
              前往设置配置 {providerName(missingKeyProvider)} 密钥
            </button>
          )}
        </div>
      )}

      <label className="flex items-start gap-gutter-sm pt-gutter-md border-t border-light-outline-variant cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => onConsentChange(event.target.checked)}
          className="w-4 h-4 mt-0.5 shrink-0 cursor-pointer"
        />
        <span className="font-body text-body-sm text-light-on-surface-variant">
          我已知晓：录音会发送到 ElevenLabs，逐字稿会发送到华贝，调用费用由我的账户承担；
          两家云服务可能保留数据，应用会在转写后尝试清理已知的 ElevenLabs 转写记录。
        </span>
      </label>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSubmit}
          disabled={!consent || submitting || validCount === 0}
          className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="font-label text-label-lg">
            {submitting ? '提交中...' : `确认提交（${validCount}）`}
          </span>
        </button>
      </div>
    </section>
  );
};
