import React from 'react';
import { ViewRoute } from '../types/meeting';

interface SidebarProps {
  currentView: ViewRoute;
  onNavigate: (view: ViewRoute) => void;
}

const NAV_ITEMS: Array<{ view: ViewRoute; icon: string; label: string }> = [
  { view: 'list', icon: 'folder_open', label: '历史纪要' },
  { view: 'import', icon: 'upload_file', label: '导入录音' },
];

export const Sidebar: React.FC<SidebarProps> = ({ currentView, onNavigate }) => {
  const isListActive = currentView === 'list' || currentView === 'detail';

  const navItemClass = (active: boolean) =>
    active
      ? 'flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 w-full text-left cursor-pointer'
      : 'flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-sm text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface border border-transparent font-label text-label-lg transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 w-full text-left cursor-pointer';

  const renderNavButton = (view: ViewRoute, icon: string, label: string) => {
    const active = view === 'list' ? isListActive : currentView === view;
    return (
      <button
        key={view}
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() => onNavigate(view)}
        className={navItemClass(active)}
      >
        <span className="flex items-center gap-gutter-md">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {icon}
          </span>
          <span>{label}</span>
        </span>
      </button>
    );
  };

  return (
    <>
      {/* Mobile Compact Header */}
      <header className="md:hidden sticky top-0 z-30 bg-light-surface-container-low border-b border-light-outline-variant px-gutter-lg py-gutter-sm flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => onNavigate('list')}
          className="flex items-center gap-gutter-sm text-left cursor-pointer"
        >
          <div className="w-7 h-7 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              graphic_eq
            </span>
          </div>
          <span className="font-title text-title-md text-light-on-surface whitespace-nowrap">
            简记 MeetingDesk
          </span>
        </button>

        <nav aria-label="移动端主导航" className="flex items-center gap-gutter-xs overflow-x-auto">
          {[...NAV_ITEMS, { view: 'settings' as ViewRoute, icon: 'settings', label: '设置' }].map(
            (item) => {
              const active = item.view === 'list' ? isListActive : currentView === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => onNavigate(item.view)}
                  className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  {item.label}
                </button>
              );
            }
          )}
        </nav>
      </header>

      {/* Persistent Desktop Left Navigation Rail */}
      <aside className="hidden md:flex w-[220px] shrink-0 min-h-screen sticky top-0 h-screen bg-light-surface-container-low border-r border-light-outline-variant flex-col justify-between p-gutter-lg">
        <div className="flex flex-col gap-gutter-xl">
          <button
            type="button"
            onClick={() => onNavigate('list')}
            className="flex items-center gap-gutter-sm px-gutter-sm pt-gutter-xs text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-sm"
          >
            <div className="w-7 h-7 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                graphic_eq
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-light-on-surface leading-tight">
                简记
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant leading-tight">
                MeetingDesk
              </span>
            </div>
          </button>

          <div className="flex flex-col gap-gutter-lg">
            <nav aria-label="主导航" className="flex flex-col gap-gutter-xs">
              {NAV_ITEMS.map((item) => renderNavButton(item.view, item.icon, item.label))}
            </nav>

            <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-xs">
              {renderNavButton('settings', 'settings', '应用设置')}
            </div>
          </div>
        </div>

        <div className="border-t border-light-outline-variant pt-gutter-md px-gutter-sm flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs text-light-on-surface-variant">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              cloud
            </span>
            <span className="font-label text-label-sm">云服务处理 · BYOK</span>
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            scribe_v2 · qwen3.8-27b
          </span>
        </div>
      </aside>
    </>
  );
};
