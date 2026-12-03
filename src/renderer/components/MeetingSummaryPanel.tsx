import React from 'react';
import type { MeetingDetail } from '../../shared/jobs';
import { EvidenceChips, EvidenceList } from './EvidenceList';

interface MeetingSummaryPanelProps {
  meeting: MeetingDetail;
  completed: Set<number>;
  pendingAction: number | null;
  onToggleAction: (index: number, done: boolean) => void;
  onRevealEvidence: (id: string) => void;
}

/** 详情页「结构化摘要与结论」标签内容。 */
export const MeetingSummaryPanel: React.FC<MeetingSummaryPanelProps> = ({
  meeting,
  completed,
  pendingAction,
  onToggleAction,
  onRevealEvidence,
}) => {
  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-xl">
      <section className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-lg">
        <p className="font-body text-body-md text-light-on-surface text-pretty max-w-prose">
          {meeting.minutes.summary}
        </p>
      </section>

      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
          <h2 className="font-title text-title-md text-light-on-surface flex items-center gap-gutter-sm">
            <span className="w-1.5 h-4 bg-light-primary rounded-sm inline-block" />
            <span>已明确的决定</span>
          </h2>
          <span className="font-mono text-mono-sm text-light-primary tabular-nums">
            {meeting.minutes.decisions.length} 项
          </span>
        </header>
        <EvidenceList
          items={meeting.minutes.decisions}
          emptyText="录音中没有明确记录的决定。"
          onSelect={onRevealEvidence}
        />
      </article>

      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
          <h2 className="font-title text-title-md text-light-on-surface">行动项与负责人</h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {meeting.minutes.actionItems.length} 项
          </span>
        </header>
        {meeting.minutes.actionItems.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant">
            录音中没有明确的行动项。
          </p>
        ) : (
          <ul className="flex flex-col gap-gutter-md">
            {meeting.minutes.actionItems.map((item, index) => {
              const done = completed.has(index);
              return (
                <li key={index} className="flex items-start gap-gutter-sm">
                  <input
                    type="checkbox"
                    id={`action-${index}`}
                    checked={done}
                    disabled={pendingAction === index}
                    onChange={(event) => onToggleAction(index, event.target.checked)}
                    className="w-4 h-4 mt-0.5 shrink-0 cursor-pointer disabled:cursor-wait"
                  />
                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor={`action-${index}`}
                      className={`font-body text-body-sm cursor-pointer ${
                        done
                          ? 'text-light-on-surface-variant line-through'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {item.text}
                    </label>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      负责人：{item.assignee ?? '未指定'} · 截止：{item.dueText ?? '未指定'}
                    </span>
                    <EvidenceChips ids={item.evidenceSegmentIds} onSelect={onRevealEvidence} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
            <h2 className="font-title text-title-md text-light-on-surface">风险</h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {meeting.minutes.risks.length} 项
            </span>
          </header>
          <EvidenceList
            items={meeting.minutes.risks}
            emptyText="本次会议没有记录到风险项。"
            onSelect={onRevealEvidence}
          />
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
            <h2 className="font-title text-title-md text-light-on-surface">待确认事项</h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {meeting.minutes.openQuestions.length} 项
            </span>
          </header>
          <EvidenceList
            items={meeting.minutes.openQuestions}
            emptyText="本次会议没有留下待确认事项。"
            onSelect={onRevealEvidence}
          />
        </article>
      </div>

      <p className="font-mono text-mono-sm text-light-on-surface-variant">
        转写：{meeting.generation.transcriptionModel} · 纪要：{meeting.generation.minutesModel}
      </p>
    </div>
  );
};
