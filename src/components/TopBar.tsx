import { Download } from 'lucide-react';
import { ActiveWorkspaceTab } from '../types/leavingCheck';

interface TopBarProps {
  activeTab: ActiveWorkspaceTab;
  onSelectTab: (tab: ActiveWorkspaceTab) => void;
  onDownloadZip: () => void;
  isExporting: boolean;
}

const NAV_ITEMS: { id: ActiveWorkspaceTab; label: string }[] = [
  { id: 'preview', label: 'Live-Vorschau' },
  { id: 'code', label: 'Android-Code' },
  { id: 'apk', label: 'APK-Anleitung' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onDownloadZip,
  isExporting,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('preview')}
          className="shrink-0 whitespace-nowrap font-semibold tracking-tight text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-50"
          style={{ fontFamily: 'var(--font-display)', fontSize: '1.125rem' }}
        >
          LeavingCheck
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Hauptnavigation"
          className="flex items-center gap-4 overflow-x-auto sm:gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative shrink-0 whitespace-nowrap py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-blue-700 dark:bg-blue-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={isExporting}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 sm:px-4 sm:text-sm dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isExporting ? 'Packt ZIP…' : 'Android-Projekt (.zip)'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
