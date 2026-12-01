import { useState } from 'react';
import {
  AlarmClock,
  Clock,
  Footprints,
  Home,
  Nfc,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  ActivityLogEntry,
  AppSettingsState,
  CheckItem,
  NfcWriteState,
  WifiPermissionState,
} from '../types/leavingCheck';
import { generateRandomNfcUid } from '../utils/timeFormat';
import { HomescreenWidgetPreview } from './HomescreenWidgetPreview';

interface HardwareTestBenchProps {
  items: CheckItem[];
  settings: AppSettingsState;
  simulatedCurrentSsid: string | null;
  permissions: WifiPermissionState;
  nfcWriteState: NfcWriteState;
  activityLog: ActivityLogEntry[];
  webNfcSupported: boolean;
  webNfcActive: boolean;
  onWidgetClick: () => void;
  onSimulateNfcScan: (uid: string, options?: { fromClosedApp?: boolean }) => void;
  onStartWebNfc: () => void;
  onSwitchNetwork: (ssid: string | null) => void;
  onTriggerWorkManager: () => void;
  onSimulateShortTrashTrip: () => void;
  onSimulateFullTripReturn: () => void;
  onSimulateDailyReset: () => void;
  onUpdatePermissions: (next: WifiPermissionState) => void;
  onResetDemoData: () => void;
}

export function HardwareTestBench({
  items,
  settings,
  simulatedCurrentSsid,
  permissions,
  nfcWriteState,
  activityLog,
  webNfcSupported,
  webNfcActive,
  onWidgetClick,
  onSimulateNfcScan,
  onStartWebNfc,
  onSwitchNetwork,
  onTriggerWorkManager,
  onSimulateShortTrashTrip,
  onSimulateFullTripReturn,
  onSimulateDailyReset,
  onUpdatePermissions,
  onResetDemoData,
}: HardwareTestBenchProps) {
  const [customUid, setCustomUid] = useState('');

  const linkedItems = items.filter((item) => item.nfcTagUid !== null);
  const homeSsidLabel = settings.homeWifiSsid ?? 'FRITZ!Box-Zuhause';

  const networkPresets: { label: string; ssid: string | null }[] = [
    { label: `${homeSsidLabel} (Heim-WLAN)`, ssid: homeSsidLabel },
    { label: 'Mobilfunk (5G)', ssid: null },
    { label: 'Café-WLAN (Fremd)', ssid: 'Cafe-Guest-5G' },
  ];

  return (
    <div className="space-y-6">
      {/* Section 0: Interactive Android Homescreen Widget Preview */}
      <HomescreenWidgetPreview items={items} onWidgetClick={onWidgetClick} />

      {/* Section 1: NFC Sticker Simulator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              NFC-Tag-Simulator
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Teste bekannte Sticker (sofortiger Haken + Vibration) oder halte einen neuen,
              unbekannten Sticker dran (Auto-Create + fokussierter Dialog).
            </p>
          </div>
          {webNfcSupported && (
            <button
              type="button"
              onClick={onStartWebNfc}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200"
            >
              <Radio className="h-4 w-4" />
              <span>{webNfcActive ? 'Web NFC aktiv' : 'Echtes Web NFC starten'}</span>
            </button>
          )}
        </div>

        <div className="mt-5 space-y-4">
          {nfcWriteState.status === 'ready' && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-100">
              <strong>Schreibmodus aktiv für „{nfcWriteState.itemTitle}“:</strong> Klicke unten auf{' '}
              <em>Leeren NFC-Sticker dranhalten</em> oder einen vorhandenen Sticker, um NDEF-Payload
              + AAR (<code className="font-mono">com.leavingcheck.app</code>) zu schreiben.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSimulateNfcScan(generateRandomNfcUid())}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 active:scale-[0.98] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              <Nfc className="h-4 w-4" />
              <span>
                {nfcWriteState.status === 'ready'
                  ? 'Leeren NFC-Sticker dranhalten & beschreiben'
                  : 'Unbekannten NFC-Sticker scannen'}
              </span>
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (customUid.trim()) {
                  onSimulateNfcScan(customUid.trim());
                  setCustomUid('');
                }
              }}
              className="flex min-w-[220px] flex-1 items-center gap-2"
            >
              <input
                type="text"
                value={customUid}
                onChange={(e) => setCustomUid(e.target.value)}
                placeholder="Eigene Hex-UID, z. B. 04:E1:2B:99"
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={!customUid.trim()}
                className="min-h-[44px] shrink-0 rounded-xl border border-slate-300 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {nfcWriteState.status === 'ready' ? 'Beschreiben' : 'Scannen'}
              </button>
            </form>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Verknüpfte Sticker direkt antippen (bei AAR-Tags auch als Hintergrund-Start testbar)
            </p>
            {linkedItems.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Aktuell sind keine NFC-Sticker verknüpft. Beschreibe einen Tag im Tab „NFC-Tags“
                oder scanne oben einen neuen Sticker.
              </p>
            ) : (
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {linkedItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      item.nfcTagUid &&
                      onSimulateNfcScan(item.nfcTagUid, {
                        fromClosedApp: nfcWriteState.status !== 'ready' && Boolean(item.nfcTagProgrammed),
                      })
                    }
                    className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-blue-800 dark:hover:bg-blue-950/30"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.title}
                      </div>
                      <div className="truncate font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {item.nfcTagUid}
                        {item.nfcTagProgrammed ? ' · NDEF+AAR' : ''}
                      </div>
                    </div>
                    <Nfc
                      className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Home Wi-Fi Return (with Grace Period) & Daily Reset Simulator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Heim-WLAN-Karenzzeit &amp; Uhrzeit-Reset testen
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Ein WLAN-Reset erfolgt erst bei Rückkehr ins Heim-WLAN nach Ablauf der Karenzzeit
            (Standard: 10 Min.) – kurzes Müllrausbringen setzt nichts zurück.
          </p>
        </div>

        {/* Unboxed status summary line */}
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-slate-100 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <span>
            Heim-WLAN:{' '}
            <strong className="font-medium text-slate-900 dark:text-slate-100">
              {settings.homeWifiSsid ?? 'Nicht gesetzt'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Karenzzeit:{' '}
            <strong className="font-medium text-slate-900 tabular-nums dark:text-slate-100">
              {settings.homeWifiResetEnabled
                ? settings.minAwayMinutesForReset === 0
                  ? 'Sofort'
                  : `${settings.minAwayMinutesForReset} Min.`
                : 'Aus'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            wasAway:{' '}
            <strong
              className={`font-mono ${
                settings.wasAwayFromHomeWifi
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {settings.wasAwayFromHomeWifi ? 'true' : 'false'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Uhrzeit:{' '}
            <strong className="font-mono text-slate-900 tabular-nums dark:text-slate-100">
              {settings.dailyTimeResetEnabled ? `${settings.dailyResetTime} Uhr` : 'Aus'}
            </strong>
          </span>
        </div>

        {/* Network switcher buttons */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {networkPresets.map((preset) => {
            const isSelected = simulatedCurrentSsid === preset.ssid;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onSwitchNetwork(preset.ssid)}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {preset.ssid ? (
                  <Wifi className="h-4 w-4 shrink-0" />
                ) : (
                  <WifiOff className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>

        {/* Targeted test scenario triggers */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSimulateShortTrashTrip}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Footprints className="h-3.5 w-3.5" />
            <span>Kurz weg (3 Min. – Müll)</span>
          </button>

          <button
            type="button"
            onClick={onSimulateFullTripReturn}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Länger weg &amp; Rückkehr</span>
          </button>

          <button
            type="button"
            onClick={onSimulateDailyReset}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <AlarmClock className="h-3.5 w-3.5" />
            <span>Uhrzeit-Reset testen</span>
          </button>

          <button
            type="button"
            onClick={onTriggerWorkManager}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>WorkManager (15 Min.)</span>
          </button>
        </div>

        {/* Simulated Android runtime permissions */}
        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={permissions.fineLocationGranted}
              onChange={(e) =>
                onUpdatePermissions({
                  ...permissions,
                  fineLocationGranted: e.target.checked,
                })
              }
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Standort (ACCESS_FINE_LOCATION)</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={permissions.backgroundLocationGranted}
              onChange={(e) =>
                onUpdatePermissions({
                  ...permissions,
                  backgroundLocationGranted: e.target.checked,
                })
              }
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Hintergrund-Standort (WorkManager)</span>
          </label>
        </div>
      </section>

      {/* Section 3: Recent Real User Actions Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Test-Protokoll (aktuelle Sitzung)
            </h2>
          </div>

          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Beispieldaten zurücksetzen</span>
          </button>
        </div>

        {activityLog.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Noch keine Aktionen protokolliert. Tippe das Homescreen-Widget an, scanne einen
            NFC-Sticker oder teste oben „Kurz weg (3 Min. – Müll)“ vs. „Länger weg &amp; Rückkehr“.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {activityLog.slice(0, 6).map((entry) => (
              <li
                key={entry.id}
                className="flex items-baseline justify-between gap-4 py-2 text-xs"
              >
                <span className="text-slate-700 dark:text-slate-300">{entry.message}</span>
                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-slate-400 tabular-nums">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {new Date(entry.timestamp).toLocaleTimeString('de-DE', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <Smartphone className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>
            Diese Vorschau bildet die exakte Logik des Kotlin-Projekts inkl. Homescreen-Widget ab.
          </span>
        </div>
      </section>
    </div>
  );
}
