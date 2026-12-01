import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  Edit3,
  ExternalLink,
  Home,
  LayoutGrid,
  Link2Off,
  ListChecks,
  Loader2,
  LocateFixed,
  MoreVertical,
  Nfc,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {
  AppSettingsState,
  AppThemeMode,
  AppUpdateState,
  CheckItem,
  HomeProfile,
  NfcWriteState,
  ReleaseUpdateInfo,
  WifiPermissionState,
} from '../types/leavingCheck';
import { formatLastChecked } from '../utils/timeFormat';

const GITHUB_URL = 'https://github.com/raphuchur/LeavingCheck';
const MIN_AWAY_PRESETS = [0, 5, 10, 15, 30, 60];

const TUTORIAL_STEPS = [
  {
    title: 'Alles geprüft vor dem Gehen',
    description:
      'Tippe Prüfpunkte wie Herd, Fenster oder Schlüssel einfach ab. Die Status-Karte oben wird grün, sobald alles erledigt ist – und merkt sich jederzeit den letzten Prüfzeitpunkt.',
    icon: CheckCircle2,
  },
  {
    title: 'NFC-Sticker für Direktstart',
    description:
      'Klebe NFC-Sticker (NTAG213/215/216) an Herd, Balkon- oder Haustür und beschreibe sie im Tab „NFC-Tags“. Danach öffnet dein entsperrtes Handy selbst bei geschlossener App direkt LeavingCheck und hakt sofort ab.',
    icon: Nfc,
  },
  {
    title: 'Mehrere Zuhause & gemeinsame Tags',
    description:
      'Lege mehrere Wohnungen an (z. B. Mein Zuhause & Bei Freundin) und wechsle oben in der Leiste oder automatisch per WLAN und NFC. Beschriebene Tags enthalten Namen und Zuhause offline – perfekt für zwei Handys ohne Account.',
    icon: Home,
  },
  {
    title: 'Automatischer Reset beim Heimkommen',
    description:
      'Hinterlege deine Heim-WLANs in den Einstellungen. Haken werden erst zurückgesetzt, wenn du nach der Karenzzeit (Standard 10 Min.) wieder heimkommst – niemals unterwegs und nicht beim kurzen Müllrausbringen.',
    icon: Wifi,
  },
  {
    title: 'Homescreen-Widget immer im Blick',
    description:
      'Halte deinen Android-Startbildschirm gedrückt → Widgets → LeavingCheck (2×1 bis 4×2). So siehst du schon vor der Tür, ob noch etwas offen ist, und öffnest die App mit einem Tipp.',
    icon: LayoutGrid,
  },
] as const;

interface MobilePreviewPhoneProps {
  homes: HomeProfile[];
  activeHome: HomeProfile;
  items: CheckItem[];
  settings: AppSettingsState;
  simulatedCurrentSsid: string | null;
  permissions: WifiPermissionState;
  onUpdatePermissions: (next: WifiPermissionState) => void;
  pendingNewNfcItem: CheckItem | null;
  nfcWriteState: NfcWriteState;
  snackbarMessage: string | null;
  isHighlighted?: boolean;
  onSelectHome: (homeId: string) => void;
  onAddHome: (name: string, initialWifiSsid: string | null, addStarterItems: boolean) => void;
  onDeleteHome: (homeId: string) => void;
  onAddWifiSsidToHome: (homeId: string, ssid: string) => void;
  onRemoveWifiSsidFromHome: (homeId: string, ssid: string) => void;
  onToggleItem: (id: string) => void;
  onAddItem: (title: string) => void;
  onRenameItem: (id: string, title: string) => void;
  onDeleteItem: (id: string) => void;
  onUnlinkNfcTag: (id: string) => void;
  onStartNfcWrite: (item: CheckItem) => void;
  onCreateItemAndStartNfcWrite: (title: string) => void;
  onCancelNfcWrite: () => void;
  onManualReset: () => void;
  onConfirmNewNfcName: (title: string) => void;
  onDismissNewNfcDialog: () => void;
  onToggleHomeWifiReset: (enabled: boolean) => void;
  onSelectMinAwayMinutes: (minutes: number) => void;
  onUpdateDailyTimeReset: (enabled: boolean, timeHHmm?: string) => void;
  onSelectThemeMode: (mode: AppThemeMode) => void;
  installedAppVersion: string;
  updateState: AppUpdateState;
  onToggleAutoUpdateCheck: (enabled: boolean) => void;
  onCheckForUpdates: () => void;
  onDownloadUpdate: (release: ReleaseUpdateInfo) => void;
  onCancelUpdateDownload: () => void;
  onInstallUpdate: () => void;
  onDismissUpdateBanner: (versionName: string) => void;
  showTutorial: boolean;
  onOpenTutorial: () => void;
  onCloseTutorial: () => void;
}

export function MobilePreviewPhone({
  homes,
  activeHome,
  items,
  settings,
  simulatedCurrentSsid,
  permissions,
  onUpdatePermissions,
  pendingNewNfcItem,
  nfcWriteState,
  snackbarMessage,
  isHighlighted = false,
  onSelectHome,
  onAddHome,
  onDeleteHome,
  onAddWifiSsidToHome,
  onRemoveWifiSsidFromHome,
  onToggleItem,
  onAddItem,
  onRenameItem,
  onDeleteItem,
  onUnlinkNfcTag,
  onStartNfcWrite,
  onCreateItemAndStartNfcWrite,
  onCancelNfcWrite,
  onManualReset,
  onConfirmNewNfcName,
  onDismissNewNfcDialog,
  onToggleHomeWifiReset,
  onSelectMinAwayMinutes,
  onUpdateDailyTimeReset,
  onSelectThemeMode,
  installedAppVersion,
  updateState,
  onToggleAutoUpdateCheck,
  onCheckForUpdates,
  onDownloadUpdate,
  onCancelUpdateDownload,
  onInstallUpdate,
  onDismissUpdateBanner,
  showTutorial,
  onOpenTutorial,
  onCloseTutorial,
}: MobilePreviewPhoneProps) {
  const [phoneTab, setPhoneTab] = useState<'checklist' | 'nfc'>('checklist');
  const [tutorialStepIndex, setTutorialStepIndex] = useState(0);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addDialogMode, setAddDialogMode] = useState<'checklist' | 'nfc'>('checklist');
  const [newItemTitle, setNewItemTitle] = useState('');
  const [renameTarget, setRenameTarget] = useState<CheckItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [nfcDialogValue, setNfcDialogValue] = useState('');
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [editingHomeId, setEditingHomeId] = useState<string>(activeHome.id);
  const [ssidInput, setSsidInput] = useState('');
  const [newHomeName, setNewHomeName] = useState('');
  const [newHomeWifi, setNewHomeWifi] = useState('');
  const [newHomeAddStarters, setNewHomeAddStarters] = useState(true);
  const [wifiHint, setWifiHint] = useState<string | null>(null);

  const nfcInputRef = useRef<HTMLInputElement | null>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  const editingHome = homes.find((h) => h.id === editingHomeId) ?? activeHome;

  useEffect(() => {
    if (pendingNewNfcItem) {
      setNfcDialogValue('');
      window.setTimeout(() => nfcInputRef.current?.focus(), 40);
    }
  }, [pendingNewNfcItem]);

  useEffect(() => {
    if (showAddDialog) {
      setNewItemTitle('');
      window.setTimeout(() => addInputRef.current?.focus(), 40);
    }
  }, [showAddDialog]);

  useEffect(() => {
    if (renameTarget) {
      setRenameValue(renameTarget.title);
      window.setTimeout(() => renameInputRef.current?.focus(), 40);
    }
  }, [renameTarget]);

  useEffect(() => {
    if (showSettingsSheet) {
      setEditingHomeId(activeHome.id);
      setSsidInput('');
      setWifiHint(null);
    }
  }, [showSettingsSheet, activeHome.id]);

  useEffect(() => {
    if (!showTutorial) return;
    setTutorialStepIndex(0);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseTutorial();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showTutorial, onCloseTutorial]);

  const totalCount = items.length;
  const checkedCount = items.filter((i) => i.isChecked).length;
  const remainingCount = totalCount - checkedCount;
  const allChecked = totalCount > 0 && remainingCount === 0;
  const shouldShowUpdateBanner =
    updateState.status === 'downloading' ||
    updateState.status === 'readyToInstall' ||
    (updateState.status === 'available' &&
      settings.dismissedUpdateVersion !== updateState.release.versionName);

  const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;

  const handleUseCurrentWifi = (target: 'existing' | 'newHome') => {
    if (!permissions.fineLocationGranted) {
      onUpdatePermissions({
        ...permissions,
        fineLocationGranted: true,
        nearbyWifiGranted: true,
      });
    }

    if (simulatedCurrentSsid) {
      if (target === 'newHome') {
        setNewHomeWifi(simulatedCurrentSsid);
      } else {
        setSsidInput(simulatedCurrentSsid);
      }
      setWifiHint(`Aktuelles WLAN erkannt: ${simulatedCurrentSsid}`);
    } else {
      setWifiHint('Aktuell nicht mit einem WLAN verbunden (wechsle rechts im Test-Panel).');
    }
  };

  return (
    <div
      className={`relative flex min-h-[720px] flex-col overflow-hidden rounded-[28px] border bg-slate-50 shadow-sm transition-all duration-200 dark:bg-slate-900 ${
        isHighlighted
          ? 'border-blue-600 ring-4 ring-blue-600/20 dark:border-blue-400 dark:ring-blue-400/20'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Material 3 TopAppBar */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
        <span
          className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {phoneTab === 'checklist' ? 'LeavingCheck' : 'NFC-Tags beschreiben'}
        </span>

        <div className="flex items-center gap-1">
          {phoneTab === 'checklist' && (
            <button
              type="button"
              onClick={onManualReset}
              title={`Checkliste „${activeHome.name}“ zurücksetzen`}
              aria-label="Aktuelles Zuhause zurücksetzen"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <RotateCcw className="h-5 w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSettingsSheet(true)}
            title="Einstellungen"
            aria-label="Einstellungen öffnen"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Horizontal Home Switcher Strip */}
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-200/70 bg-white/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/80">
        {homes.map((home) => {
          const isSelected = home.id === activeHome.id;
          return (
            <button
              key={home.id}
              type="button"
              onClick={() => onSelectHome(home.id)}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                isSelected
                  ? 'border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {isSelected && <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              <span className="max-w-[130px] truncate">{home.name}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowSettingsSheet(true)}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Zuhause</span>
        </button>
      </div>

      {/* Main Scrollable Content */}
      {phoneTab === 'checklist' ? (
        <div
          className="flex-1 space-y-3 overflow-y-auto p-4 pb-24"
          onClick={() => {
            if (openMenuId !== null) setOpenMenuId(null);
          }}
        >
          {/* Prominent Status Summary Card */}
          <div
            className={`flex items-center gap-4 rounded-2xl border p-4 transition-colors duration-200 ${
              totalCount === 0
                ? 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                : allChecked
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100'
                  : 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900/80 dark:bg-amber-950/45 dark:text-amber-100'
            }`}
          >
            {allChecked ? (
              <CheckCircle2
                className="h-8 w-8 shrink-0 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="h-8 w-8 shrink-0 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <h2 className="text-base font-semibold leading-snug">
                {totalCount === 0
                  ? 'Noch keine Prüfpunkte'
                  : allChecked
                    ? 'Alles geprüft – bereit zum Gehen'
                    : `Noch ${remainingCount} von ${totalCount} Punkten offen`}
              </h2>
              <p className="mt-0.5 text-xs opacity-80 tabular-nums">
                {activeHome.name} ·{' '}
                {totalCount === 0
                  ? 'Tippe auf + oder scanne einen NFC-Sticker.'
                  : allChecked
                    ? `Alle ${totalCount} Prüfpunkte wurden bestätigt.`
                    : `${checkedCount} von ${totalCount} erledigt · Tippen oder NFC scannen`}
              </p>
            </div>
          </div>

          {/* Subtle Dismissible GitHub Release Update Banner */}
          {shouldShowUpdateBanner &&
            (updateState.status === 'available' ||
              updateState.status === 'downloading' ||
              updateState.status === 'readyToInstall') && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/85 p-3.5 text-blue-950 dark:border-blue-800/80 dark:bg-blue-950/45 dark:text-blue-100">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Download
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">
                        {updateState.status === 'downloading'
                          ? `Lade Update v${updateState.release.versionName} …`
                          : updateState.status === 'readyToInstall'
                            ? `Update v${updateState.release.versionName} bereit`
                            : `Update v${updateState.release.versionName} verfügbar`}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed opacity-85 tabular-nums">
                        {updateState.status === 'downloading'
                          ? `${updateState.progressPercent} % · ${formatMb(updateState.downloadedBytes)} / ${formatMb(updateState.totalBytes)}`
                          : updateState.status === 'readyToInstall'
                            ? 'APK geladen – wird nach der Installation automatisch gelöscht.'
                            : `${updateState.release.releaseNotes} (${formatMb(updateState.release.apkSizeBytes)})`}
                      </p>
                    </div>
                  </div>

                  {updateState.status !== 'downloading' && (
                    <button
                      type="button"
                      onClick={() => onDismissUpdateBanner(updateState.release.versionName)}
                      aria-label="Update-Hinweis ausblenden"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-blue-800/75 hover:bg-blue-100 dark:text-blue-200/80 dark:hover:bg-blue-900/60"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {updateState.status === 'downloading' && (
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-blue-200/80 dark:bg-blue-900">
                    <div
                      className="h-full rounded-full bg-blue-700 transition-all duration-150 dark:bg-blue-400"
                      style={{ width: `${updateState.progressPercent}%` }}
                    />
                  </div>
                )}

                <div className="mt-2.5 flex justify-end">
                  {updateState.status === 'available' && (
                    <button
                      type="button"
                      onClick={() => onDownloadUpdate(updateState.release)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Laden &amp; installieren</span>
                    </button>
                  )}

                  {updateState.status === 'downloading' && (
                    <button
                      type="button"
                      onClick={onCancelUpdateDownload}
                      className="inline-flex min-h-[34px] items-center rounded-full border border-blue-300 bg-white px-3.5 py-1.5 text-xs font-medium text-blue-900 hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-100"
                    >
                      Abbrechen
                    </button>
                  )}

                  {updateState.status === 'readyToInstall' && (
                    <button
                      type="button"
                      onClick={onInstallUpdate}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Jetzt installieren</span>
                    </button>
                  )}
                </div>
              </div>
            )}

          {/* Checklist Items */}
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Keine Punkte in „{activeHome.name}“
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Lege über das Plus-Symbol einen Punkt an oder halte einen NFC-Sticker an das Gerät.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5" aria-label={`Prüfpunkte für ${activeHome.name}`}>
              {items.map((item) => {
                const isMenuOpen = openMenuId === item.id;
                return (
                  <li
                    key={item.id}
                    className={`relative rounded-2xl border transition-colors duration-150 ${
                      item.isChecked
                        ? 'border-emerald-200/80 bg-emerald-50/45 dark:border-emerald-900/60 dark:bg-emerald-950/25'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2 pr-1">
                      <button
                        type="button"
                        onClick={() => onToggleItem(item.id)}
                        className="flex min-h-[60px] flex-1 items-center gap-3.5 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                      >
                        {item.isChecked ? (
                          <CheckCircle2
                            className="h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="h-6 w-6 shrink-0 text-slate-400 dark:text-slate-500"
                            aria-hidden="true"
                          />
                        )}

                        <div className="min-w-0 flex-1">
                          <div
                            className={`truncate text-sm font-medium ${
                              item.isChecked
                                ? 'text-slate-500 line-through dark:text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.title}
                          </div>

                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            <span>{formatLastChecked(item.lastCheckedTimestamp)}</span>
                            {item.nfcTagUid && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400"
                                  title={`NFC-UID: ${item.nfcTagUid}`}
                                >
                                  <Nfc className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{item.nfcTagProgrammed ? 'NFC v2' : 'NFC'}</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="relative shrink-0">
                        <button
                          type="button"
                          aria-label={`Optionen für ${item.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId(isMenuOpen ? null : item.id);
                          }}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        {isMenuOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-2 top-11 z-20 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setRenameTarget(item);
                              }}
                              className="flex min-h-[40px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="h-4 w-4 text-slate-500" />
                              <span>Umbenennen</span>
                            </button>

                            {item.nfcTagUid && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onUnlinkNfcTag(item.id);
                                }}
                                className="flex min-h-[40px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                <Link2Off className="h-4 w-4 text-slate-500" />
                                <span>NFC-Verknüpfung entfernen</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onDeleteItem(item.id);
                              }}
                              className="flex min-h-[40px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                              <span>Löschen</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="flex-1 space-y-3.5 overflow-y-auto p-4 pb-6">
          {/* Status Card for NFC Tag Writer */}
          {nfcWriteState.status === 'idle' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="flex items-start gap-3">
                <Nfc className="mt-0.5 h-6 w-6 shrink-0 text-blue-700 dark:text-blue-400" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    NFC-Sticker für „{activeHome.name}“ beschreiben
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Speichert Prüfpunkt-Name, Zuhause-Kennung und App-Start (AAR) kompakt im
                    Offline-v2-Format (NTAG213-geeignet) – funktioniert sofort auch auf dem Handy
                    deiner Freundin.
                  </p>
                </div>
              </div>
            </div>
          )}

          {nfcWriteState.status === 'ready' && (
            <div className="rounded-2xl border border-blue-300 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950/60">
              <div className="flex items-start gap-3">
                <Nfc className="mt-0.5 h-6 w-6 shrink-0 text-blue-700 dark:text-blue-400" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold text-blue-950 dark:text-blue-100">
                    Bereit: „{nfcWriteState.itemTitle}“ ({nfcWriteState.homeName})
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-blue-900/85 dark:text-blue-200/85">
                    Halte jetzt deinen NFC-Sticker ans Smartphone (oder klicke rechts im Simulator
                    auf einen Tag, um NDEF v2 + AAR zu schreiben).
                  </p>
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={onCancelNfcWrite}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-900 hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-100"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Abbrechen</span>
                </button>
              </div>
            </div>
          )}

          {nfcWriteState.status === 'success' && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/60">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <div>
                  <h2 className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                    Sticker für „{nfcWriteState.itemTitle}“ beschrieben
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-900/85 dark:text-emerald-200/85">
                    UID <span className="font-mono">{nfcWriteState.tagUidHex}</span> ·{' '}
                    {nfcWriteState.homeName} · NDEF v2 + AAR ({nfcWriteState.byteCount} Bytes)
                    gespeichert.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Create new item directly for NFC write */}
          <button
            type="button"
            onClick={() => {
              setAddDialogMode('nfc');
              setShowAddDialog(true);
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-100/80 px-4 py-2.5 text-xs font-semibold text-blue-900 transition-colors hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-100 dark:hover:bg-blue-950"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="truncate">
              Neuen Punkt für „{activeHome.name}“ anlegen &amp; beschreiben
            </span>
          </button>

          <div>
            <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Prüfpunkte in „{activeHome.name}“
            </p>
            <ul className="space-y-2">
              {items.map((item) => {
                const isSelected =
                  nfcWriteState.status === 'ready' && nfcWriteState.itemId === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onStartNfcWrite(item)}
                      className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                          : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-800 dark:bg-slate-800/70 dark:hover:border-blue-800'
                      }`}
                    >
                      <Nfc
                        className={`h-5 w-5 shrink-0 ${
                          isSelected || item.nfcTagUid
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.title}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.nfcTagProgrammed
                            ? `v2 + AAR beschrieben (${item.nfcTagUid})`
                            : item.nfcTagUid
                              ? `Nur UID verknüpft (${item.nfcTagUid})`
                              : 'Noch kein Sticker · Tippen zum Beschreiben'}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {isSelected ? 'Aktiv' : 'Beschreiben'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* Snackbar Banner */}
      {snackbarMessage && (
        <div
          role="status"
          aria-live="polite"
          className="absolute bottom-20 left-4 right-4 z-20 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"
        >
          {snackbarMessage}
        </div>
      )}

      {/* Material 3 Floating Action Button (Checklist Tab only) */}
      {phoneTab === 'checklist' && (
        <button
          type="button"
          onClick={() => {
            setAddDialogMode('checklist');
            setShowAddDialog(true);
          }}
          aria-label="Prüfpunkt hinzufügen"
          className="absolute bottom-20 right-5 z-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-700 text-white shadow-md transition-transform duration-150 hover:bg-blue-800 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {/* Material 3 Bottom NavigationBar */}
      <nav
        aria-label="App-Navigation"
        className="grid h-16 shrink-0 grid-cols-2 border-t border-slate-200/80 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95"
      >
        <button
          type="button"
          onClick={() => {
            setPhoneTab('checklist');
            onCancelNfcWrite();
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            phoneTab === 'checklist'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <ListChecks className="h-5 w-5" aria-hidden="true" />
          <span>Checkliste</span>
        </button>

        <button
          type="button"
          onClick={() => setPhoneTab('nfc')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            phoneTab === 'nfc'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Nfc className="h-5 w-5" aria-hidden="true" />
          <span>NFC-Tags</span>
        </button>
      </nav>

      {/* Dialog: Add Item */}
      {showAddDialog && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newItemTitle.trim()) {
                if (addDialogMode === 'nfc') {
                  onCreateItemAndStartNfcWrite(newItemTitle);
                } else {
                  onAddItem(newItemTitle);
                }
                setShowAddDialog(false);
              }
            }}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              {addDialogMode === 'nfc'
                ? `Neuer NFC-Punkt (${activeHome.name})`
                : `Neuer Punkt (${activeHome.name})`}
            </h3>
            <label className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Bezeichnung
            </label>
            <input
              ref={addInputRef}
              type="text"
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              placeholder="z. B. Kaffeemaschine aus"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddDialog(false)}
                className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={!newItemTitle.trim()}
                className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {addDialogMode === 'nfc' ? 'Anlegen & beschreiben' : 'Hinzufügen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dialog: Rename Item */}
      {renameTarget && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renameValue.trim()) {
                onRenameItem(renameTarget.id, renameValue);
                setRenameTarget(null);
              }
            }}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              Prüfpunkt umbenennen
            </h3>
            <label className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Neuer Name
            </label>
            <input
              ref={renameInputRef}
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={!renameValue.trim()}
                className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Speichern
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dialog: Auto-Created New NFC Tag */}
      {pendingNewNfcItem && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onConfirmNewNfcName(nfcDialogValue);
            }}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
              <Nfc className="h-5 w-5" aria-hidden="true" />
              <span className="font-mono text-xs tabular-nums">
                {pendingNewNfcItem.nfcTagUid}
              </span>
            </div>
            <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              Neuen NFC-Check benennen
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Sticker erkannt und in „{activeHome.name}“ sofort abgehakt. Gib jetzt einen Namen
              ein.
            </p>
            <input
              ref={nfcInputRef}
              type="text"
              value={nfcDialogValue}
              onChange={(e) => setNfcDialogValue(e.target.value)}
              placeholder="z. B. Balkontür"
              className="mt-3.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              Bei Abbruch bleibt der Eintrag als „{pendingNewNfcItem.title}“ gespeichert.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onDismissNewNfcDialog}
                className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Speichern
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BottomSheet: Full Settings Menu */}
      {showSettingsSheet && (
        <div
          className="absolute inset-0 z-30 flex items-end bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setShowSettingsSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92%] w-full overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white px-5 pb-7 pt-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700"
            />

            <div className="flex items-center justify-between gap-3 pb-3">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Einstellungen
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsSheet(false)}
                aria-label="Einstellungen schließen"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 divide-y divide-slate-100 dark:divide-slate-800">
              {/* 1. Multi-Home & Wi-Fi Manager */}
              <div className="space-y-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Meine Zuhause &amp; Heim-WLANs
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Hinterlege pro Zuhause ein oder mehrere WLANs. Beim Verbinden wechselt
                    LeavingCheck automatisch dorthin.
                  </p>
                </div>

                {/* Home selector buttons inside Settings */}
                <div className="flex flex-wrap gap-1.5">
                  {homes.map((home) => {
                    const selected = home.id === editingHome.id;
                    return (
                      <button
                        key={home.id}
                        type="button"
                        onClick={() => {
                          setEditingHomeId(home.id);
                          onSelectHome(home.id);
                        }}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                        }`}
                      >
                        <Home className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{home.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Home Wi-Fi Editor */}
                <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {editingHome.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {editingHome.wifiSsids.length > 0
                          ? `WLANs: ${editingHome.wifiSsids.join(' · ')}`
                          : 'Noch kein Heim-WLAN hinterlegt'}
                      </div>
                    </div>
                    {homes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteHome(editingHome.id)}
                        aria-label={`Zuhause ${editingHome.name} löschen`}
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {editingHome.wifiSsids.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {editingHome.wifiSsids.map((ssid) => (
                        <button
                          key={ssid}
                          type="button"
                          onClick={() => onRemoveWifiSsidFromHome(editingHome.id, ssid)}
                          title={`WLAN „${ssid}“ entfernen`}
                          className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-red-300 hover:text-red-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-red-800 dark:hover:text-red-400"
                        >
                          <Wifi className="h-3 w-3 text-blue-700 dark:text-blue-400" />
                          <span>{ssid}</span>
                          <X className="h-3 w-3 opacity-60" />
                        </button>
                      ))}
                    </div>
                  )}

                  <input
                    type="text"
                    value={ssidInput}
                    onChange={(e) => setSsidInput(e.target.value)}
                    placeholder={`WLAN für „${editingHome.name}“ (SSID)`}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleUseCurrentWifi('existing')}
                      className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <LocateFixed className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                      <span>Aktuelles</span>
                    </button>
                    <button
                      type="button"
                      disabled={!ssidInput.trim()}
                      onClick={() => {
                        if (ssidInput.trim()) {
                          onAddWifiSsidToHome(editingHome.id, ssidInput);
                          setSsidInput('');
                        }
                      }}
                      className="min-h-[38px] flex-1 rounded-xl bg-blue-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      WLAN speichern
                    </button>
                  </div>
                </div>

                {/* Add New Home Form */}
                <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Neues Zuhause anlegen
                  </div>
                  <input
                    type="text"
                    value={newHomeName}
                    onChange={(e) => setNewHomeName(e.target.value)}
                    placeholder="Name, z. B. Bei Eltern oder Büro"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newHomeWifi}
                      onChange={(e) => setNewHomeWifi(e.target.value)}
                      placeholder="Heim-WLAN (optional)"
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => handleUseCurrentWifi('newHome')}
                      title="Aktuelles WLAN übernehmen"
                      aria-label="Aktuelles WLAN übernehmen"
                      className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-blue-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-400"
                    >
                      <LocateFixed className="h-4 w-4" />
                    </button>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={newHomeAddStarters}
                      onChange={(e) => setNewHomeAddStarters(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700"
                    />
                    <span>Standard-Prüfpunkte mit anlegen</span>
                  </label>
                  <button
                    type="button"
                    disabled={!newHomeName.trim()}
                    onClick={() => {
                      if (newHomeName.trim()) {
                        onAddHome(newHomeName, newHomeWifi.trim() || null, newHomeAddStarters);
                        setNewHomeName('');
                        setNewHomeWifi('');
                      }
                    }}
                    className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Zuhause hinzufügen</span>
                  </button>
                </div>

                {wifiHint && (
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-400">{wifiHint}</p>
                )}
              </div>

              {/* 2. Per-Home Wi-Fi Return Reset with Grace Period */}
              <div className="space-y-3 pt-4">
                <ToggleSettingRow
                  label="Reset bei Rückkehr ins Heim-WLAN"
                  description="Setzt nach Abwesenheit jeweils nur das Zuhause zurück, in dessen WLAN du zurückkehrst – niemals unterwegs."
                  checked={settings.homeWifiResetEnabled}
                  onChange={onToggleHomeWifiReset}
                />

                {settings.homeWifiResetEnabled && (
                  <div className="space-y-2 pt-1">
                    <div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Mindest-Abwesenheitszeit (Karenzzeit)
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        Verhindert einen Reset bei Rückkehr, wenn du nur kurz den Müll rausgebracht
                        hast.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {MIN_AWAY_PRESETS.map((minutes) => {
                        const active = settings.minAwayMinutesForReset === minutes;
                        const label =
                          minutes === 0 ? 'Sofort' : minutes === 60 ? '1 Std.' : `${minutes} Min.`;
                        return (
                          <button
                            key={minutes}
                            type="button"
                            onClick={() => onSelectMinAwayMinutes(minutes)}
                            className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                              active
                                ? 'border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Daily Fixed Time Reset */}
              <div className="space-y-3 pt-4">
                <ToggleSettingRow
                  label="Täglicher Reset zur festen Uhrzeit"
                  description="Setzt alle Zuhause einmal täglich ab der eingestellten Uhrzeit automatisch zurück – unabhängig vom WLAN."
                  checked={settings.dailyTimeResetEnabled}
                  onChange={(enabled) => onUpdateDailyTimeReset(enabled)}
                />

                {settings.dailyTimeResetEnabled && (
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="daily-reset-time"
                      className="text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Uhrzeit für Reset
                    </label>
                    <input
                      id="daily-reset-time"
                      type="time"
                      value={settings.dailyResetTime}
                      onChange={(e) => {
                        if (e.target.value) {
                          onUpdateDailyTimeReset(true, e.target.value);
                        }
                      }}
                      className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>

              {/* 4. Dark Mode / Appearance */}
              <div className="space-y-2.5 pt-4">
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Erscheinungsbild (Dark Mode)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Wechselt zwischen dem Systemdesign, hellem oder dunklem Modus.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {(
                    [
                      { id: 'system', label: 'System' },
                      { id: 'light', label: 'Hell' },
                      { id: 'dark', label: 'Dunkel' },
                    ] as { id: AppThemeMode; label: string }[]
                  ).map((option) => {
                    const active = settings.themeMode === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => onSelectThemeMode(option.id)}
                        className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Short In-App Guide & Tutorial Replay */}
              <div className="space-y-2.5 pt-4">
                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <BookOpen className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <span>Kurzanleitung</span>
                </div>
                <ul className="space-y-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  <li>
                    • Lege mehrere Zuhause (z. B. Mein Zuhause &amp; Bei Freundin) mit eigenen
                    Heim-WLANs an.
                  </li>
                  <li>
                    • NFC-Tags speichern Prüfpunkt-Name, Zuhause-Kennung und App-Start (AAR) –
                    beide Handys nutzen dieselben Sticker offline.
                  </li>
                  <li>
                    • Jeder WLAN-Reset setzt nur das jeweilige Zuhause zurück und erhält den
                    letzten Prüfzeitpunkt.
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsSheet(false);
                    onOpenTutorial();
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <BookOpen className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                  <span>Tutorial erneut anzeigen (5 Schritte)</span>
                </button>
              </div>

              {/* 6. App-Updates (GitHub Releases) */}
              <div className="space-y-3 pt-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    App-Updates (GitHub Releases)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    Installierte Version: v{installedAppVersion} ·{' '}
                    {settings.lastUpdateCheckTimestamp
                      ? `Zuletzt geprüft: ${new Date(
                          settings.lastUpdateCheckTimestamp
                        ).toLocaleTimeString('de-DE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })} Uhr`
                      : 'Noch nicht geprüft'}
                  </p>
                </div>

                <ToggleSettingRow
                  label="Automatisch nach Updates suchen"
                  description="Prüft beim App-Start max. 1× täglich auf GitHub. Nicht mehr benötigte APKs werden automatisch aus dem Cache gelöscht."
                  checked={settings.autoUpdateCheckEnabled}
                  onChange={onToggleAutoUpdateCheck}
                />

                {updateState.status === 'checking' && (
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700 dark:text-blue-400" />
                    <span>Suche nach neuem GitHub-Release …</span>
                  </div>
                )}

                {updateState.status === 'upToDate' && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    ✓ LeavingCheck v{updateState.currentVersion} ist auf dem neuesten Stand.
                  </p>
                )}

                {updateState.status === 'available' && (
                  <div className="space-y-2 rounded-2xl border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-800 dark:bg-blue-950/40">
                    <div className="text-xs font-semibold text-blue-950 dark:text-blue-100">
                      Neue Version v{updateState.release.versionName} verfügbar
                    </div>
                    <p className="text-[11px] leading-relaxed text-blue-900/80 dark:text-blue-200/80">
                      {updateState.release.releaseNotes}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onDownloadUpdate(updateState.release)}
                        className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>APK laden</span>
                      </button>
                      <a
                        href={updateState.release.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[38px] items-center justify-center rounded-xl border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-900 hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-100"
                      >
                        GitHub
                      </a>
                    </div>
                  </div>
                )}

                {updateState.status === 'downloading' && (
                  <div className="space-y-2">
                    <div className="text-xs text-slate-700 tabular-nums dark:text-slate-300">
                      Lade v{updateState.release.versionName}: {updateState.progressPercent} % ·{' '}
                      {formatMb(updateState.downloadedBytes)} / {formatMb(updateState.totalBytes)}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-blue-700 transition-all duration-150 dark:bg-blue-400"
                        style={{ width: `${updateState.progressPercent}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={onCancelUpdateDownload}
                      className="flex min-h-[38px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      Download abbrechen
                    </button>
                  </div>
                )}

                {updateState.status === 'readyToInstall' && (
                  <button
                    type="button"
                    onClick={onInstallUpdate}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Update v{updateState.release.versionName} installieren</span>
                  </button>
                )}

                {updateState.status === 'error' && (
                  <p className="text-xs text-red-600 dark:text-red-400">{updateState.message}</p>
                )}

                {updateState.status !== 'downloading' && updateState.status !== 'checking' && (
                  <button
                    type="button"
                    onClick={onCheckForUpdates}
                    className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                    <span>Nach Updates suchen</span>
                  </button>
                )}
              </div>

              {/* 7. GitHub Link */}
              <div className="space-y-2 pt-4">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <span>GitHub: raphuchur/LeavingCheck</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Compact 5-Step Onboarding Tutorial (only triggered via button in Web preview; auto-opens on first launch in Android app) */}
      {showTutorial && (() => {
        const currentStep = TUTORIAL_STEPS[tutorialStepIndex];
        const StepIcon = currentStep.icon;
        const isFirstStep = tutorialStepIndex === 0;
        const isLastStep = tutorialStepIndex === TUTORIAL_STEPS.length - 1;

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tutorial-modal-title"
            onClick={onCloseTutorial}
            className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[28px] border border-slate-200 bg-white px-6 py-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            >
              {/* Header: Step counter + always-available Skip */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                  Schritt {tutorialStepIndex + 1} von {TUTORIAL_STEPS.length}
                </span>
                <button
                  type="button"
                  onClick={onCloseTutorial}
                  className="min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50"
                >
                  Überspringen
                </button>
              </div>

              {/* Icon badge + Title + Short description */}
              <div className="mt-4 space-y-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  <StepIcon className="h-7 w-7" aria-hidden="true" />
                </div>

                <h3
                  id="tutorial-modal-title"
                  className="text-lg font-semibold leading-snug text-slate-900 dark:text-slate-50"
                >
                  {currentStep.title}
                </h3>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {currentStep.description}
                </p>
              </div>

              {/* 5-segment progress indicator */}
              <div className="mt-6 flex items-center gap-1.5" aria-hidden="true">
                {TUTORIAL_STEPS.map((step, index) => (
                  <div
                    key={step.title}
                    className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                      index <= tutorialStepIndex
                        ? 'bg-blue-700 dark:bg-blue-500'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </div>

              {/* Action row: Zurück + Weiter / Los geht’s */}
              <div className="mt-5 flex items-center justify-between gap-2">
                {!isFirstStep ? (
                  <button
                    type="button"
                    onClick={() => setTutorialStepIndex((prev) => Math.max(0, prev - 1))}
                    className="min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Zurück
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (isLastStep) {
                      onCloseTutorial();
                    } else {
                      setTutorialStepIndex((prev) =>
                        Math.min(TUTORIAL_STEPS.length - 1, prev + 1)
                      );
                    }
                  }}
                  className="min-h-[40px] rounded-full bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {isLastStep ? 'Los geht’s' : 'Weiter'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

interface ToggleSettingRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleSettingRow({ label, description, checked, onChange }: ToggleSettingRowProps) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</div>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
          checked ? 'bg-blue-700 dark:bg-blue-500' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}
