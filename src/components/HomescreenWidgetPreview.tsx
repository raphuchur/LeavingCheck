import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink } from 'lucide-react';
import { CheckItem } from '../types/leavingCheck';
import { AppTranslator } from '../utils/i18n';

interface HomescreenWidgetPreviewProps {
  activeHomeName: string;
  hasMultipleHomes: boolean;
  items: CheckItem[];
  i18n: AppTranslator;
  onWidgetClick: () => void;
}

export function HomescreenWidgetPreview({
  activeHomeName,
  hasMultipleHomes,
  items,
  i18n,
  onWidgetClick,
}: HomescreenWidgetPreviewProps) {
  const [size, setSize] = useState<'2x1' | '4x2'>('4x2');

  const total = items.length;
  const openItems = items.filter((i) => !i.isChecked);
  const checked = total - openItems.length;
  const allChecked = total > 0 && openItems.length === 0;
  const homePrefix = hasMultipleHomes ? `${activeHomeName} · ` : '';

  const latestCheckedTs = items.reduce<number | null>((max, item) => {
    if (item.lastCheckedTimestamp === null) return max;
    return max === null ? item.lastCheckedTimestamp : Math.max(max, item.lastCheckedTimestamp);
  }, null);

  const formattedTime = i18n.formatWidgetTimestamp(latestCheckedTs);

  const widgetSurfaceClass =
    total === 0
      ? 'border-slate-300 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
      : allChecked
        ? 'border-emerald-300/90 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/75 dark:text-emerald-50'
        : 'border-amber-300/90 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-50';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Android Homescreen-Widget (Live-Vorschau)
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Zeigt das aktive Zuhause, den Status und den letzten Prüfzeitpunkt. Ein Klick öffnet
            LeavingCheck.
          </p>
        </div>

        {/* Interactive size segmented control */}
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSize('2x1')}
            className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
              size === '2x1'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Kompakt 2×1
          </button>
          <button
            type="button"
            onClick={() => setSize('4x2')}
            className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
              size === '4x2'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Mittel 4×2
          </button>
        </div>
      </div>

      {/* Simulated subtle Android wallpaper surface */}
      <div className="mt-4 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-100 via-slate-100 to-blue-50/70 p-5 dark:border-slate-800 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
        <button
          type="button"
          onClick={onWidgetClick}
          className={`block text-left transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
            size === '2x1' ? 'w-full max-w-[260px]' : 'w-full max-w-[380px]'
          } rounded-[22px] border p-4 shadow-sm ${widgetSurfaceClass}`}
        >
          <div className="flex items-center gap-3">
            {allChecked ? (
              <CheckCircle2
                className="h-7 w-7 shrink-0 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="h-7 w-7 shrink-0 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
            )}

            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold leading-tight">
                {total === 0
                  ? `${homePrefix}${i18n.t('widget.empty_title')}`
                  : allChecked
                    ? `${homePrefix}${i18n.t('widget.ready_title')}`
                    : `${homePrefix}${i18n.t('widget.pending_title', {
                        remaining: openItems.length,
                        total,
                      })}`}
              </div>
              <div className="mt-0.5 truncate text-xs opacity-80 tabular-nums">
                {total === 0
                  ? i18n.t('widget.empty_subtitle')
                  : i18n.t('widget.last_checked', { time: formattedTime })}
              </div>
            </div>
          </div>

          {size === '4x2' && (
            <div className="mt-3 border-t border-black/10 pt-2.5 dark:border-white/10">
              {total === 0 ? (
                <p className="text-xs opacity-80">
                  {i18n.t('widget.detail_empty', { home: activeHomeName })}
                </p>
              ) : allChecked ? (
                <p className="text-xs opacity-85">
                  {i18n.t('widget.detail_ready', { total, home: activeHomeName })}
                </p>
              ) : (
                <ul className="space-y-0.5 text-xs opacity-90">
                  {openItems.slice(0, 3).map((item) => (
                    <li key={item.id} className="truncate">
                      • {item.title}
                    </li>
                  ))}
                  {openItems.length > 3 && (
                    <li className="text-[11px] opacity-75">
                      {i18n.t('widget.detail_more', { count: openItems.length - 3 })}
                    </li>
                  )}
                </ul>
              )}

              <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                <span>
                  {allChecked
                    ? i18n.t('widget.footer_ready', { checked, total })
                    : i18n.t('widget.footer_pending', { home: activeHomeName })}
                </span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </div>
            </div>
          )}
        </button>
      </div>
    </section>
  );
}
