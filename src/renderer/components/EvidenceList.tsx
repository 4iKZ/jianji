import React from 'react';
import type { EvidenceItem } from '../../shared/jobs';

/** 证据片段 ID 按钮组。 */
export const EvidenceChips: React.FC<{
  ids: string[];
  onSelect: (id: string) => void;
}> = ({ ids, onSelect }) => {
  if (ids.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className="font-label text-label-sm text-light-on-surface-variant">出处</span>
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => onSelect(id)}
          className="font-mono text-[11px] px-1.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-primary hover:border-light-primary cursor-pointer"
        >
          {id}
        </button>
      ))}
    </span>
  );
};

/** 带出处的条目列表。 */
export const EvidenceList: React.FC<{
  items: EvidenceItem[];
  emptyText: string;
  onSelect: (id: string) => void;
}> = ({ items, emptyText, onSelect }) => {
  if (items.length === 0) {
    return <p className="font-body text-body-sm text-light-on-surface-variant">{emptyText}</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-light-outline-variant">
      {items.map((item, index) => (
        <li
          key={`${item.evidenceSegmentIds.join('-')}-${index}`}
          className="py-gutter-md first:pt-0 last:pb-0 flex flex-col gap-gutter-xs"
        >
          <p className="font-body text-body-sm text-light-on-surface text-pretty">{item.text}</p>
          <EvidenceChips ids={item.evidenceSegmentIds} onSelect={onSelect} />
        </li>
      ))}
    </ul>
  );
};
