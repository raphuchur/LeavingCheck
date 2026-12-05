import { useState } from 'react';
import {
  AlarmClock,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Footprints,
  Home,
  Nfc,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  ActivityLogEntry,
  AppSettingsState,
  CheckItem,
  HomeProfile,
  NfcInspectState,
  NfcTagDetails,
  NfcWriteState,
  SharedNfcTagPayload,
  WifiPermissionState,
} from '../types/leavingCheck';
import { AppTranslator } from '../utils/i18n';
import { buildSimulatedForeignInspectTag } from '../utils/nfcInspector';
import { generateRandomNfcUid } from '../utils/timeFormat';
import { HomescreenWidgetPreview } from './HomescreenWidgetPreview';

interface HardwareTestBenchProps {
  homes: HomeProfile[];
  activeHome: HomeProfile;
  items: CheckItem[];
  allItems: CheckItem[];
  settings: AppSettingsState;
  i18n: AppTranslator;
  simulatedCurrentSsid: string | null;
  permissions: WifiPermissionState;
  nfcWriteState: NfcWriteState;
  nfcInspectState: NfcInspectState;
  activityLog: ActivityLogEntry[];
  webNfcSupported: boolean;
  webNfcActive: boolean;
  onWidgetClick: () => void;
  onSimulateNfcScan: (
    uid: string,
    options?: { fromClosedApp?: boolean; sharedPayload?: SharedNfcTagPayload }
  ) => void;
  onInspectTagDetails: (details: NfcTagDetails) => void;
  onStartWebNfc: () => void;
  onSwitchNetwork: (ssid: string | null) => void;
  onTriggerWorkManager: () => void;
  onSimulateShortTrashTrip: () => void;
  onSimulateFullTripReturn: () => void;
  onSimulateDailyReset: () => void;
  onUpdatePermissions: (next: WifiPermissionState) => void;
  onResetDemoData: () => void;
  onOpenTutorial: () => void;
  onSimulateFirstLaunch: () => void;
  onSimulateNextLaunch: () => void;
  installedAppVersion: string;
  cachedApkBytes: number;
  onSimulateUpdateAvailable: () => void;
  onSimulateUpdateUpToDate: () => void;
  onSimulateUpdateOfflineError: () => void;
}

export function HardwareTestBench({
  homes,
  activeHome,
  items,
  allItems,
  settings,
  i18n,
  simulatedCurrentSsid,
  permissions,
  nfcWriteState,
  nfcInspectState,
  activityLog,
  webNfcSupported,
  webNfcActive,
  onWidgetClick,
  onSimulateNfcScan,
  onInspectTagDetails,
  onStartWebNfc,
  onSwitchNetwork,
  onTriggerWorkManager,
  onSimulateShortTrashTrip,
  onSimulateFullTripReturn,
  onSimulateDailyReset,
  onUpdatePermissions,
  onResetDemoData,
  onOpenTutorial,
  onSimulateFirstLaunch,
  onSimulateNextLaunch,
  installedAppVersion,
  cachedApkBytes,
  onSimulateUpdateAvailable,
  onSimulateUpdateUpToDate,
  onSimulateUpdateOfflineError,
}: HardwareTestBenchProps) {
  const [customUid, setCustomUid] = useState('');

  const linkedItems = allItems.filter((item) => item.nfcTagUid !== null);
  const homeNameById = new Map(homes.map((h) => [h.id, h.name]));

  const networkPresets: { label: string; ssid: string | null }[] = [
    ...homes.flatMap((home) =>
      home.wifiSsids.map((ssid) => ({
        label: `${ssid} (${home.name})`,
        ssid,
      }))
    ),
    { label: 'Mobilfunk (5G)', ssid: null },
    { label: 'Café-WLAN (Fremd)', ssid: 'Cafe-Guest-5G' },
  ];

  const handleSimulateForeignApartmentTag = () => {
    onSimulateNfcScan('04:FA:19:77:2C:88:80', {
      fromClosedApp: true,
      sharedPayload: {
        version: 3,
        homeShareKey: 'eltern77',
        homeName: 'Bei Eltern',
        itemTitle: 'Bügeleisen aus',
        wifiSsid: 'Telekom-Eltern-5G',
      },
    });
  };

  const handleSimulatePartnerRenamedTag = () => {
    const partnerHome = homes.find((h) => h.id !== activeHome.id) ?? activeHome;
    const sampleItem =
      allItems.find((item) => item.homeId === partnerHome.id && item.nfcTagUid !== null) ??
      linkedItems[0];
    if (!sampleItem || !sampleItem.nfcTagUid) return;
    const targetHome = homes.find((h) => h.id === sampleItem.homeId) ?? partnerHome;
    const nextHomeName =
      targetHome.name === 'Wohnung Julia' ? 'Bei Freundin (Neu)' : 'Wohnung Julia';
    const nextItemTitle =
      sampleItem.title === 'Herd & Espresso aus' ? 'Herd komplett aus' : 'Herd & Espresso aus';

    onSimulateNfcScan(sampleItem.nfcTagUid, {
      fromClosedApp: true,
      sharedPayload: {
        version: 3,
        homeShareKey: targetHome.shareKey,
        homeName: nextHomeName,
        itemTitle: nextItemTitle,
        wifiSsid: targetHome.wifiSsids[0] ?? null,
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Section 0: Interactive Android Homescreen Widget Preview */}
      <HomescreenWidgetPreview
        activeHomeName={activeHome.name}
        hasMultipleHomes={homes.length > 1}
        items={items}
        i18n={i18n}
        onWidgetClick={onWidgetClick}
      />

      {/* Section 1: NFC Sticker Simulator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              NFC-Tag-Simulator (Multi-Zuhause &amp; Partner-Sharing)
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Tippe Sticker aus jedem Zuhause an (wechselt automatisch ins richtige Zuhause),
              beschreibe Tags im v3-Format (inkl. Heim-WLAN) oder scanne einen fremden Wohnungs-Tag.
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
              <strong>
                Schreibmodus aktiv für „{nfcWriteState.itemTitle}“ ({nfcWriteState.homeName}):
              </strong>{' '}
              Klicke unten auf <em>Leeren NFC-Sticker beschreiben</em> oder einen vorhandenen
              Sticker, um NDEF v3 (inkl. Heim-WLAN, falls Platz reicht) + AAR (
              <code className="font-mono">com.leavingcheck.app</code>) zu schreiben.
            </div>
          )}

          {nfcInspectState.isActive && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-100">
              <strong>Live-Inspektor aktiv:</strong> Klicke unten einen beliebigen verknüpften
              Sticker oder einen der Test-Tags an, um Chip-Modell, Hersteller, UID, Speicherbalken,
              NDEF-Records &amp; Rohdaten im NFC-Tab anzuzeigen, ohne etwas abzuhaken.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSimulateNfcScan(generateRandomNfcUid())}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 active:scale-[0.98] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              title="Prüft das oben gewählte WLAN, um das Zuhause automatisch zu erkennen"
            >
              <Nfc className="h-4 w-4" />
              <span>
                {nfcWriteState.status === 'ready'
                  ? 'Leeren NFC-Sticker beschreiben'
                  : 'Unbekannten NFC-Sticker scannen'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSimulateForeignApartmentTag}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-100 dark:hover:bg-blue-950"
            >
              <Users className="h-4 w-4" />
              <span>Fremde Wohnung (v3 + WLAN) scannen</span>
            </button>

            {linkedItems.length > 0 && (
              <button
                type="button"
                onClick={handleSimulatePartnerRenamedTag}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Umbenannten Partner-Tag testen</span>
              </button>
            )}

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

            <div className="border-t border-slate-100 pt-3.5 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Fremde, leere &amp; schreibgeschützte Tags für den Live-Inspektor testen
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onInspectTagDetails(buildSimulatedForeignInspectTag('url_ntag215'))}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>URL-Tag (NTAG215)</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onInspectTagDetails(buildSimulatedForeignInspectTag('blank_ntag213'))
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Leerer Sticker (NTAG213)</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onInspectTagDetails(buildSimulatedForeignInspectTag('readonly_st25tv'))
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Schreibgeschützt (ST25TV / Type 5)</span>
                </button>
              </div>
            </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Alle verknüpften Sticker (alle Zuhause – beim Antippen wird automatisch gewechselt)
            </p>
            {linkedItems.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Aktuell sind keine NFC-Sticker verknüpft. Beschreibe einen Tag im Tab „NFC-Tags“.
              </p>
            ) : (
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {linkedItems.map((item) => {
                  const homeLabel = homeNameById.get(item.homeId) ?? 'Zuhause';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        item.nfcTagUid &&
                        onSimulateNfcScan(item.nfcTagUid, {
                          fromClosedApp:
                            nfcWriteState.status !== 'ready' && Boolean(item.nfcTagProgrammed),
                        })
                      }
                      className={`flex min-h-[52px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        item.needsTagRewrite
                          ? 'border-amber-300 bg-amber-50/60 hover:border-amber-400 hover:bg-amber-50 dark:border-amber-800/80 dark:bg-amber-950/30 dark:hover:border-amber-700'
                          : 'border-slate-200 bg-slate-50/70 hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-blue-800 dark:hover:bg-blue-950/30'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.title}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          <span>{homeLabel}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono">{item.nfcTagUid}</span>
                          {item.nfcTagProgrammed
                            ? item.tagVersion === 3
                              ? item.writtenWifiSsid
                                ? ` · v3 + WLAN (${item.writtenWifiSsid})`
                                : ' · v3+AAR'
                              : ' · v2 (Update empfohlen)'
                            : ' · nur UID (Update empfohlen)'}
                        </div>
                        {(item.needsTagRewrite ||
                          !item.nfcTagProgrammed ||
                          (item.tagVersion ?? 2) < 3) && (
                          <div className="truncate text-[11px] font-medium text-amber-700 dark:text-amber-400">
                            {i18n.t('nfc.row_needs_rewrite')}
                          </div>
                        )}
                      </div>
                      <Nfc
                        className={`h-4 w-4 shrink-0 ${
                          item.needsTagRewrite
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-blue-700 dark:text-blue-400'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Multi-Home Wi-Fi Return (with Grace Period) & Daily Reset Simulator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Mehr-Zuhause-WLAN &amp; getrennte Karenzzeit testen
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Wechsle unten zwischen den Heim-WLANs: LeavingCheck schaltet automatisch ins passende
            Zuhause um und setzt nach Ablauf der Karenzzeit nur dieses eine Zuhause zurück.
          </p>
        </div>

        {/* Unboxed status summary per home */}
        <div className="mt-4 space-y-1.5 border-y border-slate-100 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          {homes.map((home) => (
            <div key={home.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {home.name}
                {home.id === activeHome.id ? ' (aktiv)' : ''}:
              </strong>
              <span>
                {home.wifiSsids.length > 0 ? home.wifiSsids.join(', ') : 'Kein WLAN'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                wasAway:{' '}
                <strong
                  className={`font-mono ${
                    home.wasAwayFromWifi
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {home.wasAwayFromWifi ? 'true' : 'false'}
                </strong>
              </span>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-x-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              Karenzzeit:{' '}
              <strong className="font-medium text-slate-800 tabular-nums dark:text-slate-200">
                {settings.homeWifiResetEnabled
                  ? settings.minAwayMinutesForReset === 0
                    ? 'Sofort'
                    : `${settings.minAwayMinutesForReset} Min.`
                  : 'Aus'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Uhrzeit-Reset:{' '}
              <strong className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                {settings.dailyTimeResetEnabled ? `${settings.dailyResetTime} Uhr` : 'Aus'}
              </strong>
            </span>
          </div>
        </div>

        {/* Network switcher buttons */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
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
            <span>Kurz weg (3 Min. – {activeHome.name})</span>
          </button>

          <button
            type="button"
            onClick={onSimulateFullTripReturn}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Rückkehr ({activeHome.name})</span>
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
            <span>Hintergrund-Check (15 Min.)</span>
          </button>
        </div>

        {/* Simulated Android runtime permissions + First-Launch / Next-Launch flow test */}
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-3.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={permissions.fineLocationGranted}
                onChange={(e) =>
                  onUpdatePermissions({
                    ...permissions,
                    fineLocationGranted: e.target.checked,
                    nearbyWifiGranted: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Standort (WLAN-Erkennung)</span>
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
              <span>Hintergrund-Standort (autom. WLAN-Reset)</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={permissions.installPackagesGranted}
                onChange={(e) =>
                  onUpdatePermissions({
                    ...permissions,
                    installPackagesGranted: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>App-Updates installieren</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Berechtigungs-Abfrage:{' '}
              <strong className="font-medium text-slate-800 dark:text-slate-200">
                {(settings.permissionPromptStage ?? 2) === 0
                  ? 'Erststart offen'
                  : settings.permissionPromptStage === 1
                    ? '1× Erinnerung beim nächsten Start aktiv'
                    : 'Abgeschlossen'}
              </strong>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onSimulateFirstLaunch}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-900 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-100 dark:hover:bg-blue-950"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Erststart simulieren</span>
              </button>

              <button
                type="button"
                onClick={onSimulateNextLaunch}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Nächsten App-Start simulieren</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2.5: GitHub Releases Update & APK Cache Cleanup Simulator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Update-Check (GitHub Releases) &amp; APK-Cache testen
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Simuliere ein neues GitHub-Release, um Banner, direkten APK-Download, Installation und
            automatische Cache-Löschung in der App-Vorschau zu testen.
          </p>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-y border-slate-100 py-2.5 text-xs text-slate-600 tabular-nums dark:border-slate-800 dark:text-slate-300">
          <span>
            Installiert:{' '}
            <strong className="font-mono text-slate-900 dark:text-slate-100">
              v{installedAppVersion}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Update-Cache:{' '}
            <strong className="font-mono text-slate-900 dark:text-slate-100">
              {cachedApkBytes > 0
                ? `${(cachedApkBytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
                : '0 MB (leer)'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Auto-Check (24h):{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {settings.autoUpdateCheckEnabled ? 'Aktiv' : 'Aus'}
            </strong>
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSimulateUpdateAvailable}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-900 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-100 dark:hover:bg-blue-950"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Neues GitHub-Release simulieren</span>
          </button>

          <button
            type="button"
            onClick={onSimulateUpdateUpToDate}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Bereits aktuell</span>
          </button>

          <button
            type="button"
            onClick={onSimulateUpdateOfflineError}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline-Fehler</span>
          </button>
        </div>
      </section>

      {/* Section 3: Recent Real User Actions Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Test-Protokoll (aktuelle Sitzung)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenTutorial}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-950"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Tutorial testen (5 Schritte)</span>
            </button>

            <button
              type="button"
              onClick={onResetDemoData}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Beispieldaten zurücksetzen</span>
            </button>
          </div>
        </div>

        {activityLog.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Noch keine Aktionen protokolliert. Wechsle oben ins WLAN „Vodafone-Julia (Bei
            Freundin)“, tippe einen NFC-Sticker an oder teste „Fremde Wohnung (v3 + WLAN) scannen“.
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
            Diese Vorschau bildet die exakte Mehr-Zuhause- &amp; NFC-v3-Logik (inkl. Heim-WLAN) des
            Kotlin-Projekts ab.
          </span>
        </div>
      </section>
    </div>
  );
}
