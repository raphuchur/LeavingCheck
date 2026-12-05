import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  HardDriveDownload,
  HelpCircle,
  Home,
  LayoutGrid,
  Link2Off,
  ListChecks,
  Loader2,
  LocateFixed,
  MoreVertical,
  Nfc,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import {
  AppSettingsState,
  AppThemeMode,
  AppUpdateState,
  BackupImportMode,
  CheckItem,
  HomeProfile,
  NfcInspectState,
  NfcWriteState,
  PendingBackupImport,
  PendingTagRewrite,
  PendingUnknownNfcTag,
  PermissionPromptMode,
  ReleaseChangelogLine,
  ReleaseUpdateInfo,
  WifiPermissionState,
} from '../types/leavingCheck';
import { MAX_BACKUP_BYTES } from '../utils/backup';
import { AppTranslator, LANGUAGE_SYSTEM } from '../utils/i18n';
import { NfcTagDetailsPanel } from './NfcTagDetailsPanel';

const GITHUB_URL = 'https://github.com/raphuchur/LeavingCheck';
const MIN_AWAY_PRESETS = [0, 5, 10, 15, 30, 60];

const TUTORIAL_STEP_DEFS = [
  { titleKey: 'tutorial.step1_title', descKey: 'tutorial.step1_desc', icon: CheckCircle2 },
  { titleKey: 'tutorial.step2_title', descKey: 'tutorial.step2_desc', icon: Nfc },
  { titleKey: 'tutorial.step3_title', descKey: 'tutorial.step3_desc', icon: Home },
  { titleKey: 'tutorial.step4_title', descKey: 'tutorial.step4_desc', icon: Wifi },
  { titleKey: 'tutorial.step5_title', descKey: 'tutorial.step5_desc', icon: LayoutGrid },
] as const;

interface MobilePreviewPhoneProps {
  homes: HomeProfile[];
  activeHome: HomeProfile;
  items: CheckItem[];
  allItems: CheckItem[];
  settings: AppSettingsState;
  simulatedCurrentSsid: string | null;
  permissions: WifiPermissionState;
  onUpdatePermissions: (next: WifiPermissionState) => void;
  pendingUnknownNfcTag: PendingUnknownNfcTag | null;
  pendingTagRewrite: PendingTagRewrite | null;
  pendingBackupImport: PendingBackupImport | null;
  nfcWriteState: NfcWriteState;
  nfcInspectState: NfcInspectState;
  snackbarMessage: string | null;
  isHighlighted?: boolean;
  onSelectHome: (homeId: string) => void;
  onAddHome: (name: string, initialWifiSsid: string | null, addStarterItems: boolean) => void;
  onRenameHome: (homeId: string, newName: string) => void;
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
  onToggleNfcInspectMode: () => void;
  onStopNfcInspectMode: () => void;
  onClearNfcInspectResult: () => void;
  onManualReset: () => void;
  onSelectHomeForUnknownTag: (homeId: string) => void;
  onBackToHomeSelectForUnknownTag: () => void;
  onEquipExistingItemWithUnknownTag: (itemId: string) => void;
  onCreateNewItemWithUnknownTag: (title: string) => void;
  onConfirmDirectNewNfcItemName: (title: string) => void;
  onDismissUnknownNfcTagDialog: () => void;
  onDismissPendingTagRewrite: () => void;
  onSimulateRewriteTap: (tagUidHex: string) => void;
  onToggleHomeWifiReset: (enabled: boolean) => void;
  onSelectMinAwayMinutes: (minutes: number) => void;
  onUpdateDailyTimeReset: (enabled: boolean, timeHHmm?: string) => void;
  onSelectThemeMode: (mode: AppThemeMode) => void;
  i18n: AppTranslator;
  onSelectLanguage: (languageCode: string) => void;
  onShareBackup: () => void;
  onSaveBackupFile: () => void;
  onImportBackupFileText: (rawText: string, fileSizeBytes?: number) => void;
  onConfirmBackupImport: (mode: BackupImportMode, applySettingsOnMerge: boolean) => void;
  onDismissPendingBackupImport: () => void;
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
  activePermissionPromptMode: PermissionPromptMode | null;
  onOpenPermissionsDialog: () => void;
  onDismissPermissionPrompt: () => void;
}

export function MobilePreviewPhone({
  homes,
  activeHome,
  items,
  allItems,
  settings,
  simulatedCurrentSsid,
  permissions,
  onUpdatePermissions,
  pendingUnknownNfcTag,
  pendingTagRewrite,
  pendingBackupImport,
  nfcWriteState,
  nfcInspectState,
  snackbarMessage,
  isHighlighted = false,
  onSelectHome,
  onAddHome,
  onRenameHome,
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
  onToggleNfcInspectMode,
  onStopNfcInspectMode,
  onClearNfcInspectResult,
  onManualReset,
  onSelectHomeForUnknownTag,
  onBackToHomeSelectForUnknownTag,
  onEquipExistingItemWithUnknownTag,
  onCreateNewItemWithUnknownTag,
  onConfirmDirectNewNfcItemName,
  onDismissUnknownNfcTagDialog,
  onDismissPendingTagRewrite,
  onSimulateRewriteTap,
  onToggleHomeWifiReset,
  onSelectMinAwayMinutes,
  onUpdateDailyTimeReset,
  onSelectThemeMode,
  i18n,
  onSelectLanguage,
  onShareBackup,
  onSaveBackupFile,
  onImportBackupFileText,
  onConfirmBackupImport,
  onDismissPendingBackupImport,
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
  activePermissionPromptMode,
  onOpenPermissionsDialog,
  onDismissPermissionPrompt,
}: MobilePreviewPhoneProps) {
  const [phoneTab, setPhoneTab] = useState<'checklist' | 'nfc'>('checklist');
  const [tutorialStepIndex, setTutorialStepIndex] = useState(0);
  const [followUpPermissionIds, setFollowUpPermissionIds] = useState<
    ('location' | 'background' | 'updates')[]
  >(['location', 'background', 'updates']);
  const [simSystemPromptTarget, setSimSystemPromptTarget] = useState<
    'location' | 'background' | 'updates' | null
  >(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addDialogMode, setAddDialogMode] = useState<'checklist' | 'nfc'>('checklist');
  const [newItemTitle, setNewItemTitle] = useState('');
  const [renameTarget, setRenameTarget] = useState<CheckItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameHomeTarget, setRenameHomeTarget] = useState<HomeProfile | null>(null);
  const [renameHomeValue, setRenameHomeValue] = useState('');
  const [nfcDialogValue, setNfcDialogValue] = useState('');
  const [unknownTagActionMode, setUnknownTagActionMode] = useState<'existing' | 'new'>('existing');
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [settingsView, setSettingsView] = useState<
    'overview' | 'homes' | 'reset' | 'appearance' | 'backup' | 'updatesHelp'
  >('overview');
  const [backupImportMode, setBackupImportMode] = useState<BackupImportMode>('replace');
  const [mergeApplySettings, setMergeApplySettings] = useState(false);
  const [showNewHomeForm, setShowNewHomeForm] = useState(false);
  const [showGuideExpanded, setShowGuideExpanded] = useState(false);
  const [editingHomeId, setEditingHomeId] = useState<string>(activeHome.id);
  const [ssidInput, setSsidInput] = useState('');
  const [newHomeName, setNewHomeName] = useState('');
  const [newHomeWifi, setNewHomeWifi] = useState('');
  const [newHomeAddStarters, setNewHomeAddStarters] = useState(true);
  const [wifiHint, setWifiHint] = useState<string | null>(null);
  const [expandedNfcItemIds, setExpandedNfcItemIds] = useState<string[]>([]);
  const [liveInspectExpanded, setLiveInspectExpanded] = useState(true);

  useEffect(() => {
    setSimSystemPromptTarget(null);
    if (activePermissionPromptMode === 'follow_up') {
      const missing: ('location' | 'background' | 'updates')[] = [];
      if (!permissions.fineLocationGranted) missing.push('location');
      if (!permissions.backgroundLocationGranted) missing.push('background');
      if (!permissions.installPackagesGranted) missing.push('updates');
      setFollowUpPermissionIds(
        missing.length > 0 ? missing : ['location', 'background', 'updates']
      );
    } else if (activePermissionPromptMode) {
      setFollowUpPermissionIds(['location', 'background', 'updates']);
    }
    // Capture snapshot only when dialog opens or mode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePermissionPromptMode]);

  const toggleNfcItemExpanded = (itemId: string) => {
    setExpandedNfcItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const openSettings = (
    target: 'overview' | 'homes' | 'reset' | 'appearance' | 'backup' | 'updatesHelp' = 'overview',
    expandNewHome = false
  ) => {
    setSettingsView(target);
    setShowNewHomeForm(expandNewHome);
    setShowSettingsSheet(true);
  };

  const closeSettings = () => {
    setShowSettingsSheet(false);
    setSettingsView('overview');
    setShowNewHomeForm(false);
  };

  const nfcInputRef = useRef<HTMLInputElement | null>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const renameHomeInputRef = useRef<HTMLInputElement | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const editingHome = homes.find((h) => h.id === editingHomeId) ?? activeHome;

  useEffect(() => {
    if (nfcInspectState.lastResult) {
      setLiveInspectExpanded(true);
    }
  }, [nfcInspectState.lastResult?.inspectedAtEpochMillis]);

  useEffect(() => {
    if (pendingBackupImport) {
      setBackupImportMode('replace');
      setMergeApplySettings(false);
    }
  }, [pendingBackupImport]);

  useEffect(() => {
    if (pendingUnknownNfcTag) {
      setNfcDialogValue('');
      if (pendingUnknownNfcTag.step === 'choose_action') {
        setUnknownTagActionMode('existing');
      }
      if (pendingUnknownNfcTag.step === 'name_direct') {
        window.setTimeout(() => nfcInputRef.current?.focus(), 40);
      }
    }
  }, [pendingUnknownNfcTag?.tagUidHex, pendingUnknownNfcTag?.step, pendingUnknownNfcTag?.selectedHomeId]);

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
    if (renameHomeTarget) {
      setRenameHomeValue(renameHomeTarget.name);
      window.setTimeout(() => renameHomeInputRef.current?.focus(), 40);
    }
  }, [renameHomeTarget]);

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

  const formatMb = (bytes: number) => i18n.formatBytesMb(bytes);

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
      setWifiHint(i18n.t('settings.wifi_detected', { ssid: simulatedCurrentSsid }));
    } else {
      setWifiHint(i18n.t('settings.wifi_not_connected_preview'));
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
          {phoneTab === 'checklist'
            ? i18n.t('topbar.title_checklist')
            : i18n.t('topbar.title_nfc_writer')}
        </span>

        <div className="flex items-center gap-1">
          {phoneTab === 'checklist' && (
            <button
              type="button"
              onClick={onManualReset}
              title={i18n.t('topbar.reset_home_cd')}
              aria-label={i18n.t('topbar.reset_home_cd')}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <RotateCcw className="h-5 w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => openSettings('overview', false)}
            title={i18n.t('topbar.settings_cd')}
            aria-label={i18n.t('topbar.settings_cd')}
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
          onClick={() => openSettings('homes', true)}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{i18n.t('home.add_chip')}</span>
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
                  ? i18n.t('status.empty_title')
                  : allChecked
                    ? i18n.t('status.ready_title')
                    : i18n.t('status.pending_title', {
                        remaining: remainingCount,
                        total: totalCount,
                      })}
              </h2>
              <p className="mt-0.5 text-xs opacity-80 tabular-nums">
                {activeHome.name} ·{' '}
                {totalCount === 0
                  ? i18n.t('status.empty_subtitle')
                  : allChecked
                    ? i18n.t('status.ready_subtitle', { total: totalCount })
                    : i18n.t('status.pending_subtitle', {
                        checked: checkedCount,
                        total: totalCount,
                      })}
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
                          ? i18n.t('update.banner_downloading_title', {
                              version: updateState.release.versionName,
                            })
                          : updateState.status === 'readyToInstall'
                            ? i18n.t('update.banner_ready_title', {
                                version: updateState.release.versionName,
                              })
                            : i18n.t('update.banner_available_title', {
                                version: updateState.release.versionName,
                              })}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed opacity-85 tabular-nums">
                        {updateState.status === 'downloading'
                          ? `${updateState.progressPercent} % · ${formatMb(updateState.downloadedBytes)} / ${formatMb(updateState.totalBytes)}`
                          : updateState.status === 'readyToInstall'
                            ? i18n.t('update.banner_ready_desc')
                            : updateState.release.changelogLines &&
                                updateState.release.changelogLines.length > 0
                              ? `${updateState.release.apkFileName} · ${formatMb(updateState.release.apkSizeBytes)}`
                              : `${updateState.release.releaseNotes} (${formatMb(updateState.release.apkSizeBytes)})`}
                      </p>
                    </div>
                  </div>

                  {updateState.status !== 'downloading' && (
                    <button
                      type="button"
                      onClick={() => onDismissUpdateBanner(updateState.release.versionName)}
                      aria-label={i18n.t('update.banner_dismiss_cd')}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-blue-800/75 hover:bg-blue-100 dark:text-blue-200/80 dark:hover:bg-blue-900/60"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {updateState.status === 'available' && (
                  <ReleaseChangelogBlock
                    release={updateState.release}
                    i18n={i18n}
                    initiallyCollapsed={false}
                    previewBulletLimit={3}
                  />
                )}

                {updateState.status === 'readyToInstall' &&
                  updateState.release.changelogLines &&
                  updateState.release.changelogLines.length > 0 && (
                    <ReleaseChangelogBlock
                      release={updateState.release}
                      i18n={i18n}
                      initiallyCollapsed={true}
                      previewBulletLimit={3}
                    />
                  )}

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
                      <span>{i18n.t('update.banner_download_install')}</span>
                    </button>
                  )}

                  {updateState.status === 'downloading' && (
                    <button
                      type="button"
                      onClick={onCancelUpdateDownload}
                      className="inline-flex min-h-[34px] items-center rounded-full border border-blue-300 bg-white px-3.5 py-1.5 text-xs font-medium text-blue-900 hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-100"
                    >
                      {i18n.t('dialog.cancel')}
                    </button>
                  )}

                  {updateState.status === 'readyToInstall' && (
                    <button
                      type="button"
                      onClick={onInstallUpdate}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{i18n.t('update.banner_install_now')}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

          {/* Checklist Items */}
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {i18n.t('checklist.empty_home_title', { home: activeHome.name })}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {i18n.t('checklist.empty_home_desc')}
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5" aria-label={activeHome.name}>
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
                            <span>{i18n.formatLastChecked(item.lastCheckedTimestamp)}</span>
                            {item.nfcTagUid && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400"
                                  title={`NFC-UID: ${item.nfcTagUid}`}
                                >
                                  <Nfc className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>
                                    {item.nfcTagProgrammed
                                      ? `NFC v${item.tagVersion ?? 3}`
                                      : 'NFC'}
                                  </span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="relative shrink-0">
                        <button
                          type="button"
                          aria-label={`${i18n.t('item.options_cd')} (${item.title})`}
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
                              <span>{i18n.t('item.menu_rename')}</span>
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
                                <span>{i18n.t('item.menu_unlink_nfc')}</span>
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
                              <span>{i18n.t('item.menu_delete')}</span>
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
                    {i18n.t('nfc.idle_title', { home: activeHome.name })}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {i18n.t('nfc.idle_desc')}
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
                    {i18n.t('nfc.ready_title', {
                      title: nfcWriteState.itemTitle,
                      home: nfcWriteState.homeName,
                    })}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-blue-900/85 dark:text-blue-200/85">
                    {i18n.t('nfc.ready_desc')}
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
                  <span>{i18n.t('dialog.cancel')}</span>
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
                    {i18n.t('nfc.success_title', { title: nfcWriteState.itemTitle })}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-900/85 dark:text-emerald-200/85">
                    {i18n.t('nfc.success_desc', {
                      uidPrefix: `UID ${nfcWriteState.tagUidHex} · `,
                      home: nfcWriteState.homeName,
                      bytes: nfcWriteState.byteCount,
                      wifiSuffix: nfcWriteState.wifiSsidIncluded
                        ? i18n.t('nfc.success_wifi_included', {
                            wifi: nfcWriteState.wifiSsidIncluded,
                          })
                        : nfcWriteState.wifiOmittedDueToSpace
                          ? i18n.t('nfc.success_wifi_omitted')
                          : '',
                    })}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Live Scan Inspector Card ("Tag auslesen") */}
          <div
            className={`rounded-2xl border p-4 transition-colors ${
              nfcInspectState.isActive
                ? 'border-blue-300 bg-blue-50/75 dark:border-blue-800 dark:bg-blue-950/50'
                : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/80'
            }`}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <Search
                  className="mt-0.5 h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {nfcInspectState.isActive
                      ? i18n.t('nfc.inspect_card_ready_title')
                      : i18n.t('nfc.inspect_card_title')}
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {nfcInspectState.isActive
                      ? i18n.t('nfc.inspect_card_ready_desc')
                      : i18n.t('nfc.inspect_card_idle_desc')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleNfcInspectMode}
                className={`inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  nfcInspectState.isActive
                    ? 'border border-blue-300 bg-white text-blue-900 hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-100'
                    : 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                }`}
              >
                {nfcInspectState.isActive
                  ? i18n.t('nfc.inspect_stop_btn')
                  : i18n.t('nfc.inspect_start_btn')}
              </button>
            </div>

            {nfcInspectState.isReading && (
              <div className="mt-3 flex items-center gap-2 text-xs text-blue-800 dark:text-blue-200">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{i18n.t('nfc.inspect_reading')}</span>
              </div>
            )}

            {nfcInspectState.errorMessage && (
              <p className="mt-2.5 text-xs font-medium text-red-700 dark:text-red-400">
                {nfcInspectState.errorMessage}
              </p>
            )}

            {nfcInspectState.lastResult && (() => {
              const result = nfcInspectState.lastResult;
              const matchedItem = result.uidHex
                ? allItems.find(
                    (candidate) =>
                      candidate.nfcTagUid?.toUpperCase() === result.uidHex?.toUpperCase()
                  ) ?? null
                : null;
              const matchedHomeName = matchedItem
                ? homes.find((h) => h.id === matchedItem.homeId)?.name ?? activeHome.name
                : null;

              return (
                <div className="mt-3 border-t border-slate-200/80 pt-3 dark:border-slate-700/80">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setLiveInspectExpanded((prev) => !prev)}
                      aria-expanded={liveInspectExpanded}
                      className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {result.chipModel ?? i18n.t('nfc.inspect_unknown')}
                          {result.uidHex ? ` · ${result.uidHex}` : ''}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {matchedItem && matchedHomeName
                            ? i18n.t('nfc.inspect_linked_match', {
                                title: matchedItem.title,
                                home: matchedHomeName,
                              })
                            : i18n.t('nfc.inspect_unlinked_tag')}
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 dark:text-slate-400 ${
                          liveInspectExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={onClearNfcInspectResult}
                      className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-2.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                    >
                      {i18n.t('nfc.inspect_clear_btn')}
                    </button>
                  </div>

                  {liveInspectExpanded && (
                    <div className="mt-2.5 border-t border-slate-200/70 pt-3 dark:border-slate-700/70">
                      <NfcTagDetailsPanel details={result} i18n={i18n} />
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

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
              {i18n.t('nfc.create_and_write', { home: activeHome.name })}
            </span>
          </button>

          <div>
            <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              {i18n.t('nfc.items_header', { home: activeHome.name })}
            </p>
            <ul className="space-y-2">
              {items.map((item) => {
                const isSelected =
                  nfcWriteState.status === 'ready' && nfcWriteState.itemId === item.id;
                const isExpanded = expandedNfcItemIds.includes(item.id);
                const details = item.tagDetails ?? null;

                const subtitleText =
                  item.needsTagRewrite && item.nfcTagUid
                    ? i18n.t('nfc.row_needs_rewrite')
                    : details && details.maxBytes > 0
                      ? i18n.t('nfc.row_linked_chip', {
                          chip: details.chipModel ?? i18n.t('nfc.inspect_unknown'),
                          used: details.usedBytes,
                          max: details.maxBytes,
                        })
                      : item.nfcTagUid
                        ? i18n.t('nfc.row_linked_uid', { uid: item.nfcTagUid })
                        : i18n.t('nfc.row_unlinked');

                return (
                  <li
                    key={item.id}
                    className={`rounded-2xl border transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-1 pr-1.5">
                      <button
                        type="button"
                        onClick={() => toggleNfcItemExpanded(item.id)}
                        aria-expanded={isExpanded}
                        aria-label={
                          isExpanded
                            ? `${i18n.t('nfc.row_collapse_cd')} (${item.title})`
                            : `${i18n.t('nfc.row_expand_cd')} (${item.title})`
                        }
                        className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-l-2xl px-4 py-3 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 dark:hover:bg-slate-800/70"
                      >
                        <Nfc
                          className={`h-5 w-5 shrink-0 ${
                            isSelected || item.nfcTagUid
                              ? 'text-blue-700 dark:text-blue-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {item.title}
                          </div>
                          <div
                            className={`truncate text-[11px] tabular-nums ${
                              item.needsTagRewrite && item.nfcTagUid
                                ? 'font-medium text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {subtitleText}
                          </div>
                        </div>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 dark:text-slate-500 ${
                            isExpanded ? 'rotate-180 text-slate-700 dark:text-slate-200' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onStartNfcWrite(item)}
                        className={`inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          isSelected
                            ? 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                            : 'text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60'
                        }`}
                      >
                        {isSelected ? i18n.t('nfc.action_active') : i18n.t('nfc.action_write')}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-200/80 px-4 py-3.5 dark:border-slate-700/80">
                        {details ? (
                          <NfcTagDetailsPanel details={details} i18n={i18n} />
                        ) : item.nfcTagUid ? (
                          <div className="space-y-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {i18n.t('nfc.inspect_field_uid')}
                              </span>
                              <span className="font-mono text-[11px] font-medium text-slate-900 tabular-nums dark:text-slate-100">
                                {item.nfcTagUid}
                              </span>
                            </div>
                            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                              {i18n.t('nfc.inspect_no_details_yet')}
                            </p>
                          </div>
                        ) : (
                          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                            {i18n.t('nfc.inspect_no_tag_yet')}
                          </p>
                        )}
                      </div>
                    )}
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
          aria-label={i18n.t('topbar.add_item_cd')}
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
            onStopNfcInspectMode();
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            phoneTab === 'checklist'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <ListChecks className="h-5 w-5" aria-hidden="true" />
          <span>{i18n.t('nav.checklist')}</span>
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
          <span>{i18n.t('nav.nfc_tags')}</span>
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
                ? i18n.t('dialog.add_nfc_item_title', { home: activeHome.name })
                : i18n.t('dialog.add_item_title', { home: activeHome.name })}
            </h3>
            <label className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-400">
              {i18n.t('dialog.item_label')}
            </label>
            <input
              ref={addInputRef}
              type="text"
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              placeholder={i18n.t('dialog.item_placeholder')}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddDialog(false)}
                className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {i18n.t('dialog.cancel')}
              </button>
              <button
                type="submit"
                disabled={!newItemTitle.trim()}
                className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {addDialogMode === 'nfc'
                  ? i18n.t('dialog.add_nfc_item_confirm')
                  : i18n.t('dialog.add_item_confirm')}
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
              {i18n.t('dialog.rename_item_title')}
            </h3>
            <label className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-400">
              {i18n.t('dialog.rename_item_label')}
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
                {i18n.t('dialog.cancel')}
              </button>
              <button
                type="submit"
                disabled={!renameValue.trim()}
                className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {i18n.t('dialog.save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dialog: Unknown NFC Tag Setup (Wi-Fi Home Detection -> Equip Existing / Create New -> Optional v3 Write) */}
      {pendingUnknownNfcTag && (() => {
        const selectedHome =
          homes.find((h) => h.id === pendingUnknownNfcTag.selectedHomeId) ??
          pendingUnknownNfcTag.linkedHome ??
          activeHome;
        const untaggedItemsInHome = allItems.filter(
          (item) => item.homeId === selectedHome.id && !item.nfcTagUid
        );
        const linkedItem = pendingUnknownNfcTag.linkedItem;
        const linkedHome = pendingUnknownNfcTag.linkedHome ?? selectedHome;
        const matchedViaWifi =
          pendingUnknownNfcTag.wifiMatchedHomeId !== null &&
          pendingUnknownNfcTag.wifiMatchedHomeId === selectedHome.id &&
          Boolean(pendingUnknownNfcTag.detectedWifiSsid);

        return (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              {/* Tag UID Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
                  <Nfc className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span className="font-mono text-xs tabular-nums">
                    {pendingUnknownNfcTag.tagUidHex}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onDismissUnknownNfcTagDialog}
                  aria-label={i18n.t('dialog.cancel')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* STEP 1: SELECT HOME (unmatched Wi-Fi + multiple homes) */}
              {pendingUnknownNfcTag.step === 'select_home' && (
                <div>
                  <h3 className="mt-2 text-lg font-semibold leading-snug text-slate-900 dark:text-slate-50">
                    {i18n.t('dialog.unknown_nfc_select_home_title')}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {pendingUnknownNfcTag.detectedWifiSsid
                      ? i18n.t('dialog.unknown_nfc_select_home_desc_wifi', {
                          wifi: pendingUnknownNfcTag.detectedWifiSsid,
                        })
                      : i18n.t('dialog.unknown_nfc_select_home_desc_no_wifi')}
                  </p>

                  <div className="mt-4 max-h-[240px] space-y-2 overflow-y-auto pr-0.5">
                    {homes.map((home) => {
                      const untaggedCount = allItems.filter(
                        (item) => item.homeId === home.id && !item.nfcTagUid
                      ).length;
                      const countLabel =
                        untaggedCount === 0
                          ? i18n.t('dialog.unknown_nfc_home_all_tagged')
                          : untaggedCount === 1
                            ? i18n.t('dialog.unknown_nfc_home_untagged_one')
                            : i18n.t('dialog.unknown_nfc_home_untagged_many', {
                                count: untaggedCount,
                              });
                      return (
                        <button
                          key={home.id}
                          type="button"
                          onClick={() => onSelectHomeForUnknownTag(home.id)}
                          className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-blue-400 hover:bg-blue-50/60 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-blue-500 dark:hover:bg-blue-950/40"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Home
                              className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {home.name}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {countLabel}
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={onDismissUnknownNfcTagDialog}
                      className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {i18n.t('dialog.cancel')}
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: CHOOSE ACTION (Equip existing untagged item vs. create new item) */}
              {pendingUnknownNfcTag.step === 'choose_action' && (
                <div>
                  <h3 className="mt-2 text-lg font-semibold leading-snug text-slate-900 dark:text-slate-50">
                    {i18n.t('dialog.unknown_nfc_choose_title')}
                  </h3>

                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      {matchedViaWifi ? (
                        <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Home className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                      )}
                      <span>
                        {matchedViaWifi && pendingUnknownNfcTag.detectedWifiSsid
                          ? i18n.t('dialog.unknown_nfc_wifi_context', {
                              home: selectedHome.name,
                              wifi: pendingUnknownNfcTag.detectedWifiSsid,
                            })
                          : i18n.t('dialog.unknown_nfc_home_context', {
                              home: selectedHome.name,
                            })}
                      </span>
                    </span>
                    {homes.length > 1 && (
                      <button
                        type="button"
                        onClick={onBackToHomeSelectForUnknownTag}
                        className="font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        {i18n.t('dialog.unknown_nfc_change_home')}
                      </button>
                    )}
                  </div>

                  {/* Segmented Toggle */}
                  <div className="mt-3.5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setUnknownTagActionMode('existing')}
                      className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        unknownTagActionMode === 'existing'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-50'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {i18n.t('dialog.unknown_nfc_mode_existing')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUnknownTagActionMode('new');
                        window.setTimeout(() => nfcInputRef.current?.focus(), 30);
                      }}
                      className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        unknownTagActionMode === 'new'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-50'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {i18n.t('dialog.unknown_nfc_mode_new')}
                    </button>
                  </div>

                  {unknownTagActionMode === 'existing' ? (
                    <div className="mt-3">
                      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {i18n.t('dialog.unknown_nfc_existing_hint')}
                      </p>
                      <div className="mt-2.5 max-h-[200px] space-y-1.5 overflow-y-auto pr-0.5">
                        {untaggedItemsInHome.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onEquipExistingItemWithUnknownTag(item.id)}
                            className="flex min-h-[46px] w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition-colors hover:border-blue-400 hover:bg-blue-50/60 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-blue-500 dark:hover:bg-blue-950/40"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {item.isChecked ? (
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Circle
                                  className="h-4 w-4 shrink-0 text-slate-400"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                                {item.title}
                              </span>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                          </button>
                        ))}
                      </div>
                      <div className="mt-4 flex justify-end">
                        <button
                          type="button"
                          onClick={onDismissUnknownNfcTagDialog}
                          className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {i18n.t('dialog.cancel')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onCreateNewItemWithUnknownTag(nfcDialogValue);
                      }}
                      className="mt-3"
                    >
                      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {i18n.t('dialog.unknown_nfc_new_hint')}
                      </p>
                      <input
                        ref={nfcInputRef}
                        type="text"
                        value={nfcDialogValue}
                        onChange={(e) => setNfcDialogValue(e.target.value)}
                        placeholder={i18n.t('dialog.new_nfc_placeholder')}
                        className="mt-2.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <div className="mt-4 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={onDismissUnknownNfcTagDialog}
                          className="min-h-[40px] rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {i18n.t('dialog.cancel')}
                        </button>
                        <button
                          type="submit"
                          className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                        >
                          {i18n.t('dialog.unknown_nfc_create_btn')}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* STEP 3: NAME DIRECT (All items already tagged -> created directly, now name it) */}
              {pendingUnknownNfcTag.step === 'name_direct' && linkedItem && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onConfirmDirectNewNfcItemName(nfcDialogValue);
                  }}
                >
                  <h3 className="mt-2 text-lg font-semibold leading-snug text-slate-900 dark:text-slate-50">
                    {i18n.t('dialog.unknown_nfc_direct_title')}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {i18n.t('dialog.unknown_nfc_direct_desc', { home: linkedHome.name })}
                  </p>
                  <input
                    ref={nfcInputRef}
                    type="text"
                    value={nfcDialogValue}
                    onChange={(e) => setNfcDialogValue(e.target.value)}
                    placeholder={i18n.t('dialog.new_nfc_placeholder')}
                    className="mt-3.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {i18n.t('dialog.new_nfc_fallback_hint', { title: linkedItem.title })}
                  </p>
                  <div className="mt-5 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={onDismissUnknownNfcTagDialog}
                      className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {i18n.t('dialog.later')}
                    </button>
                    <button
                      type="submit"
                      className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      {i18n.t('dialog.save')}
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 4: OFFER WRITE (UID already linked, optionally write NDEF v3 + Home Wi-Fi + AAR) */}
              {pendingUnknownNfcTag.step === 'offer_write' && linkedItem && (
                <div>
                  <div className="mt-2.5 flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-semibold">
                      {i18n.t('dialog.unknown_nfc_write_linked_badge', {
                        title: linkedItem.title,
                      })}
                    </span>
                  </div>

                  <h3 className="mt-2 text-lg font-semibold leading-snug text-slate-900 dark:text-slate-50">
                    {i18n.t('dialog.unknown_nfc_write_title')}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {i18n.t('dialog.unknown_nfc_write_desc', { home: linkedHome.name })}
                  </p>

                  <div className="mt-3.5 flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 dark:border-blue-800/80 dark:bg-blue-950/50 dark:text-blue-100">
                    <Nfc
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">
                      {i18n.t('dialog.unknown_nfc_write_ready_hint')}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onSimulateRewriteTap(pendingUnknownNfcTag.tagUidHex)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 active:scale-[0.99] dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      <Nfc className="h-4 w-4" aria-hidden="true" />
                      <span>{i18n.t('dialog.unknown_nfc_write_simulate_btn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onDismissUnknownNfcTagDialog}
                      className="min-h-[42px] w-full rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {i18n.t('dialog.unknown_nfc_write_done_btn')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Dialog: Outdated NFC Tag Rewrite Prompt (Checked off + Armed Write Mode) */}
      {pendingTagRewrite && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold">
                {i18n.t('dialog.rewrite_tag_checked_badge', {
                  title: pendingTagRewrite.itemTitle,
                })}
              </span>
            </div>

            <h3 className="mt-2.5 text-lg font-semibold leading-snug text-slate-900 dark:text-slate-50">
              {i18n.t('dialog.rewrite_tag_title')}
            </h3>

            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {i18n.t('dialog.rewrite_tag_desc')}
            </p>

            {(pendingTagRewrite.outdatedTagFormat ||
              pendingTagRewrite.outdatedTagHomeName ||
              pendingTagRewrite.outdatedTagItemTitle ||
              pendingTagRewrite.wifiUpdateNeeded) && (
              <div className="mt-3 space-y-1 rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                {pendingTagRewrite.outdatedTagFormat && (
                  <div>{i18n.t('dialog.rewrite_tag_format_upgrade')}</div>
                )}
                {pendingTagRewrite.outdatedTagHomeName && (
                  <div>
                    {i18n.t('dialog.rewrite_tag_home_change', {
                      old: pendingTagRewrite.outdatedTagHomeName,
                      new: pendingTagRewrite.homeName,
                    })}
                  </div>
                )}
                {pendingTagRewrite.outdatedTagItemTitle && (
                  <div>
                    {i18n.t('dialog.rewrite_tag_item_change', {
                      old: pendingTagRewrite.outdatedTagItemTitle,
                      new: pendingTagRewrite.itemTitle,
                    })}
                  </div>
                )}
                {pendingTagRewrite.wifiUpdateNeeded && (
                  <div>
                    {pendingTagRewrite.outdatedTagWifiSsid && pendingTagRewrite.targetWifiSsid
                      ? i18n.t('dialog.rewrite_tag_wifi_change', {
                          old: pendingTagRewrite.outdatedTagWifiSsid,
                          new: pendingTagRewrite.targetWifiSsid,
                        })
                      : pendingTagRewrite.targetWifiSsid
                        ? i18n.t('dialog.rewrite_tag_wifi_add', {
                            new: pendingTagRewrite.targetWifiSsid,
                          })
                        : pendingTagRewrite.outdatedTagWifiSsid
                          ? i18n.t('dialog.rewrite_tag_wifi_remove', {
                              old: pendingTagRewrite.outdatedTagWifiSsid,
                            })
                          : null}
                  </div>
                )}
              </div>
            )}

            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-100">
              <Nfc className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
              <span>{i18n.t('dialog.rewrite_tag_ready_hint')}</span>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onSimulateRewriteTap(pendingTagRewrite.tagUidHex)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Nfc className="h-4 w-4" aria-hidden="true" />
                <span>{i18n.t('dialog.rewrite_tag_simulate_btn')}</span>
              </button>
              <button
                type="button"
                onClick={onDismissPendingTagRewrite}
                className="min-h-[40px] w-full rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {i18n.t('dialog.later')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog: Rename Home (layers cleanly above Settings Bottom Sheet) */}
      {renameHomeTarget && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renameHomeValue.trim()) {
                onRenameHome(renameHomeTarget.id, renameHomeValue);
                setRenameHomeTarget(null);
              }
            }}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              {i18n.t('dialog.rename_home_title')}
            </h3>
            <label className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-400">
              {i18n.t('dialog.rename_home_label')}
            </label>
            <input
              ref={renameHomeInputRef}
              type="text"
              value={renameHomeValue}
              onChange={(e) => setRenameHomeValue(e.target.value)}
              placeholder={i18n.t('dialog.rename_home_placeholder')}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameHomeTarget(null)}
                className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {i18n.t('dialog.cancel')}
              </button>
              <button
                type="submit"
                disabled={!renameHomeValue.trim()}
                className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {i18n.t('dialog.save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BottomSheet: Structured Settings Overview & Submenus */}
      {showSettingsSheet && (() => {
        const formatGraceLabel = (minutes: number) =>
          minutes === 0
            ? i18n.t('settings.grace_immediate')
            : minutes === 60
              ? i18n.t('settings.grace_hour')
              : i18n.t('settings.grace_minutes', { minutes });

        const totalWifis = homes.reduce((acc, h) => acc + h.wifiSsids.length, 0);
        const totalNfcTags = allItems.filter((item) => Boolean(item.nfcTagUid)).length;
        const backupSummary = i18n.t('settings.cat_backup_summary', {
          homes: homes.length,
          items: allItems.length,
          tags: totalNfcTags,
        });
        const homePart =
          homes.length === 1
            ? i18n.t('settings.summary_home_one')
            : i18n.t('settings.summary_home_many', { count: homes.length });
        const wifiPart =
          totalWifis === 0
            ? i18n.t('settings.summary_wifi_none')
            : totalWifis === 1
              ? i18n.t('settings.summary_wifi_one')
              : i18n.t('settings.summary_wifi_many', { count: totalWifis });
        const homesSummary = `${homePart} · ${wifiPart}`;

        const resetParts: string[] = [];
        if (settings.homeWifiResetEnabled) {
          resetParts.push(
            i18n.t('settings.summary_reset_wifi', {
              grace: formatGraceLabel(settings.minAwayMinutesForReset),
            })
          );
        }
        if (settings.dailyTimeResetEnabled) {
          resetParts.push(
            i18n.t('settings.summary_reset_daily', { time: settings.dailyResetTime })
          );
        }
        const resetSummary =
          resetParts.length > 0 ? resetParts.join(' · ') : i18n.t('settings.summary_reset_off');

        const themeLabel =
          settings.themeMode === 'system'
            ? i18n.t('settings.theme_system')
            : settings.themeMode === 'light'
              ? i18n.t('settings.theme_light')
              : i18n.t('settings.theme_dark');
        const langLabel =
          settings.languageCode === LANGUAGE_SYSTEM
            ? i18n.t('settings.language_system', { language: i18n.systemLanguageName })
            : (i18n.availableLanguages.find((l) => l.code === settings.languageCode)?.nativeName ??
              i18n.systemLanguageName);
        const appearanceSummary = `${themeLabel} · ${langLabel}`;

        const highlightUpdates =
          updateState.status === 'available' ||
          updateState.status === 'downloading' ||
          updateState.status === 'readyToInstall';
        const updatesSummary =
          updateState.status === 'available'
            ? i18n.t('settings.summary_updates_available', {
                version: updateState.release.versionName,
              })
            : updateState.status === 'downloading'
              ? i18n.t('settings.summary_updates_downloading', {
                  version: updateState.release.versionName,
                })
              : updateState.status === 'readyToInstall'
                ? i18n.t('settings.summary_updates_ready', {
                    version: updateState.release.versionName,
                  })
                : i18n.t('settings.summary_updates_current', { version: installedAppVersion });

        const sheetTitle =
          settingsView === 'overview'
            ? i18n.t('settings.title')
            : settingsView === 'homes'
              ? i18n.t('settings.cat_homes')
              : settingsView === 'reset'
                ? i18n.t('settings.cat_reset')
                : settingsView === 'appearance'
                  ? i18n.t('settings.cat_appearance')
                  : settingsView === 'backup'
                    ? i18n.t('settings.cat_backup')
                    : i18n.t('settings.cat_updates_help');

        return (
          <div
            className="absolute inset-0 z-30 flex items-end bg-slate-950/55 backdrop-blur-xs"
            onClick={closeSettings}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90%] w-full flex-col overflow-hidden rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            >
              {/* Drag handle + persistent header */}
              <div className="shrink-0 border-b border-slate-100 px-4 pb-3 pt-3 dark:border-slate-800">
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700"
                />

                <div className="flex items-center gap-1.5">
                  {settingsView !== 'overview' && (
                    <button
                      type="button"
                      onClick={() => setSettingsView('overview')}
                      aria-label={i18n.t('settings.back_cd')}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                  )}

                  <h3
                    className={`min-w-0 flex-1 truncate text-lg font-semibold text-slate-900 dark:text-slate-50 ${
                      settingsView === 'overview' ? 'pl-1.5' : ''
                    }`}
                  >
                    {sheetTitle}
                  </h3>

                  <button
                    type="button"
                    onClick={closeSettings}
                    aria-label={i18n.t('settings.close_cd')}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Submenu Content */}
              <div className="flex-1 overflow-y-auto px-5 pb-7 pt-3">
                {settingsView === 'overview' && (
                  <div className="space-y-4">
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(
                        [
                          {
                            id: 'homes',
                            icon: Home,
                            title: i18n.t('settings.cat_homes'),
                            subtitle: homesSummary,
                            highlight: false,
                          },
                          {
                            id: 'reset',
                            icon: Clock,
                            title: i18n.t('settings.cat_reset'),
                            subtitle: resetSummary,
                            highlight: false,
                          },
                          {
                            id: 'appearance',
                            icon: Palette,
                            title: i18n.t('settings.cat_appearance'),
                            subtitle: appearanceSummary,
                            highlight: false,
                          },
                          {
                            id: 'backup',
                            icon: HardDriveDownload,
                            title: i18n.t('settings.cat_backup'),
                            subtitle: backupSummary,
                            highlight: false,
                          },
                          {
                            id: 'updatesHelp',
                            icon: HelpCircle,
                            title: i18n.t('settings.cat_updates_help'),
                            subtitle: updatesSummary,
                            highlight: highlightUpdates,
                          },
                        ] as const
                      ).map((cat) => {
                        const CatIcon = cat.icon;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSettingsView(cat.id)}
                            className="flex min-h-[64px] w-full items-center gap-3.5 py-2.5 text-left transition-colors hover:bg-slate-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:bg-slate-800/50"
                          >
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                cat.highlight
                                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-400'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              <CatIcon className="h-4.5 w-4.5" aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {cat.title}
                              </div>
                              <div
                                className={`mt-0.5 truncate text-xs tabular-nums ${
                                  cat.highlight
                                    ? 'font-medium text-blue-700 dark:text-blue-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {cat.subtitle}
                              </div>
                            </div>
                            <ChevronRight
                              className="h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-500"
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                      {i18n.t('settings.version_footer', { version: installedAppVersion })}
                    </p>
                  </div>
                )}

                {settingsView === 'homes' && (
                  <div className="space-y-4">
                    <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {i18n.t('settings.homes_desc')}
                    </p>

                    {/* Home selector buttons */}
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
                            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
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
                              ? i18n.t('settings.wifi_list_prefix', {
                                  list: editingHome.wifiSsids.join(' · '),
                                })
                              : i18n.t('settings.no_wifi_saved')}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => setRenameHomeTarget(editingHome)}
                            aria-label={i18n.t('settings.rename_home_cd')}
                            title={i18n.t('settings.rename_home_cd')}
                            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {homes.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteHome(editingHome.id)}
                              aria-label={i18n.t('settings.delete_home_cd')}
                              title={i18n.t('settings.delete_home_cd')}
                              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {editingHome.wifiSsids.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {editingHome.wifiSsids.map((ssid) => (
                            <button
                              key={ssid}
                              type="button"
                              onClick={() => onRemoveWifiSsidFromHome(editingHome.id, ssid)}
                              title={i18n.t('settings.remove_wifi_cd')}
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
                        placeholder={i18n.t('settings.wifi_input_label', {
                          home: editingHome.name,
                        })}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleUseCurrentWifi('existing')}
                          className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <LocateFixed className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                          <span>{i18n.t('settings.wifi_current_btn')}</span>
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
                          {i18n.t('settings.wifi_save_btn')}
                        </button>
                      </div>
                    </div>

                    {wifiHint && (
                      <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                        {wifiHint}
                      </p>
                    )}

                    {/* Collapsible Add New Home Form */}
                    <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                      {!showNewHomeForm ? (
                        <button
                          type="button"
                          onClick={() => setShowNewHomeForm(true)}
                          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                        >
                          <Plus className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                          <span>{i18n.t('settings.show_new_home_btn')}</span>
                        </button>
                      ) : (
                        <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {i18n.t('settings.new_home_title')}
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowNewHomeForm(false)}
                              className="min-h-[32px] rounded-lg px-2 text-xs font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                            >
                              {i18n.t('dialog.cancel')}
                            </button>
                          </div>

                          <input
                            type="text"
                            value={newHomeName}
                            onChange={(e) => setNewHomeName(e.target.value)}
                            placeholder={i18n.t('settings.new_home_name_label')}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={newHomeWifi}
                              onChange={(e) => setNewHomeWifi(e.target.value)}
                              placeholder={i18n.t('settings.new_home_wifi_label')}
                              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                            />
                            <button
                              type="button"
                              onClick={() => handleUseCurrentWifi('newHome')}
                              title={i18n.t('settings.use_current_wifi_cd')}
                              aria-label={i18n.t('settings.use_current_wifi_cd')}
                              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-slate-300 bg-white text-blue-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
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
                            <span>{i18n.t('settings.add_starter_items')}</span>
                          </label>
                          <button
                            type="button"
                            disabled={!newHomeName.trim()}
                            onClick={() => {
                              if (newHomeName.trim()) {
                                onAddHome(
                                  newHomeName,
                                  newHomeWifi.trim() || null,
                                  newHomeAddStarters
                                );
                                setNewHomeName('');
                                setNewHomeWifi('');
                                setShowNewHomeForm(false);
                              }
                            }}
                            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{i18n.t('settings.add_home_btn')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {settingsView === 'reset' && (
                  <div className="space-y-4 divide-y divide-slate-100 dark:divide-slate-800">
                    {/* Wi-Fi Return Reset + Grace Period + Location note */}
                    <div className="space-y-3">
                      <ToggleSettingRow
                        label={i18n.t('settings.wifi_reset_title')}
                        description={i18n.t('settings.wifi_reset_desc')}
                        checked={settings.homeWifiResetEnabled}
                        onChange={onToggleHomeWifiReset}
                      />

                      {settings.homeWifiResetEnabled && (
                        <div className="space-y-2 pt-1">
                          <div>
                            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {i18n.t('settings.grace_period_title')}
                            </div>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                              {i18n.t('settings.grace_period_desc')}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {MIN_AWAY_PRESETS.map((minutes) => {
                              const active = settings.minAwayMinutesForReset === minutes;
                              return (
                                <button
                                  key={minutes}
                                  type="button"
                                  onClick={() => onSelectMinAwayMinutes(minutes)}
                                  className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                                    active
                                      ? 'border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                                  }`}
                                >
                                  {formatGraceLabel(minutes)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {i18n.t('settings.location_note')}
                      </p>

                      {permissions.fineLocationGranted && !permissions.backgroundLocationGranted && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePermissions({
                              ...permissions,
                              backgroundLocationGranted: true,
                            })
                          }
                          className="flex min-h-[40px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-blue-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-slate-800"
                        >
                          {i18n.t('settings.bg_location_btn')}
                        </button>
                      )}
                    </div>

                    {/* Daily Fixed-Time Reset */}
                    <div className="space-y-3 pt-4">
                      <ToggleSettingRow
                        label={i18n.t('settings.daily_reset_title')}
                        description={i18n.t('settings.daily_reset_desc')}
                        checked={settings.dailyTimeResetEnabled}
                        onChange={(enabled) => onUpdateDailyTimeReset(enabled)}
                      />

                      {settings.dailyTimeResetEnabled && (
                        <div className="flex items-center justify-between gap-3">
                          <label
                            htmlFor="daily-reset-time"
                            className="text-xs font-medium text-slate-700 dark:text-slate-300"
                          >
                            {i18n.t('settings.daily_time_label')}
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
                  </div>
                )}

                {settingsView === 'appearance' && (
                  <div className="space-y-5 divide-y divide-slate-100 dark:divide-slate-800">
                    {/* Appearance / Theme */}
                    <div className="space-y-2.5">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {i18n.t('settings.theme_title')}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {i18n.t('settings.theme_desc')}
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                        {(
                          [
                            { id: 'system', label: i18n.t('settings.theme_system') },
                            { id: 'light', label: i18n.t('settings.theme_light') },
                            { id: 'dark', label: i18n.t('settings.theme_dark') },
                          ] as { id: AppThemeMode; label: string }[]
                        ).map((option) => {
                          const active = settings.themeMode === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() => onSelectThemeMode(option.id)}
                              className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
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

                    {/* Language Switcher */}
                    <div className="space-y-2.5 pt-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {i18n.t('settings.language_title')}
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {i18n.t('settings.language_desc')}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectLanguage(LANGUAGE_SYSTEM)}
                          className={`min-h-[40px] whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                            settings.languageCode === LANGUAGE_SYSTEM
                              ? 'border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                          }`}
                        >
                          {i18n.t('settings.language_system', {
                            language: i18n.systemLanguageName,
                          })}
                        </button>

                        {i18n.availableLanguages.map((lang) => {
                          const active = settings.languageCode === lang.code;
                          return (
                            <button
                              key={lang.code}
                              type="button"
                              onClick={() => onSelectLanguage(lang.code)}
                              className={`min-h-[40px] whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                                active
                                  ? 'border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                              }`}
                            >
                              {lang.nativeName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {settingsView === 'backup' && (
                  <div className="space-y-5 divide-y divide-slate-100 dark:divide-slate-800">
                    {/* Current data inventory */}
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {i18n.t('backup.inventory_title')}
                      </div>
                      <p className="text-sm font-medium text-slate-900 tabular-nums dark:text-slate-100">
                        {i18n.t('backup.inventory_counts', {
                          homes: homes.length,
                          items: allItems.length,
                          tags: totalNfcTags,
                          wifis: totalWifis,
                        })}
                      </p>
                    </div>

                    {/* Export section (old device) */}
                    <div className="space-y-3 pt-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {i18n.t('backup.export_title')}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {i18n.t('backup.export_desc')}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={onShareBackup}
                          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                        >
                          <Share2 className="h-4 w-4" aria-hidden="true" />
                          <span>{i18n.t('backup.share_btn')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={onSaveBackupFile}
                          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                        >
                          <Download className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                          <span>{i18n.t('backup.save_file_btn')}</span>
                        </button>
                      </div>
                    </div>

                    {/* Import section (new device) */}
                    <div className="space-y-3 pt-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {i18n.t('backup.import_title')}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {i18n.t('backup.import_desc')}
                        </p>
                      </div>

                      <input
                        ref={backupFileInputRef}
                        type="file"
                        accept=".json,application/json,text/plain"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = '';
                          if (!file) return;
                          if (file.size > MAX_BACKUP_BYTES) {
                            onImportBackupFileText('', file.size);
                            return;
                          }
                          file
                            .text()
                            .then((text) => onImportBackupFileText(text, file.size))
                            .catch(() => onImportBackupFileText(''));
                        }}
                      />

                      <button
                        type="button"
                        onClick={() => backupFileInputRef.current?.click()}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <Upload className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                        <span>{i18n.t('backup.import_btn')}</span>
                      </button>
                    </div>
                  </div>
                )}

                {settingsView === 'updatesHelp' && (
                  <div className="space-y-5 divide-y divide-slate-100 dark:divide-slate-800">
                    {/* App Updates (GitHub Releases) */}
                    <div className="space-y-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {i18n.t('settings.updates_title')}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {i18n.t('settings.updates_installed_version', {
                            version: installedAppVersion,
                            lastCheck: settings.lastUpdateCheckTimestamp
                              ? i18n.formatUpdateCheckTime(settings.lastUpdateCheckTimestamp)
                              : i18n.t('settings.updates_never_checked'),
                          })}
                        </p>
                      </div>

                      <ToggleSettingRow
                        label={i18n.t('settings.updates_auto_title')}
                        description={i18n.t('settings.updates_auto_desc')}
                        checked={settings.autoUpdateCheckEnabled}
                        onChange={onToggleAutoUpdateCheck}
                      />

                      {updateState.status === 'checking' && (
                        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700 dark:text-blue-400" />
                          <span>{i18n.t('settings.updates_checking')}</span>
                        </div>
                      )}

                      {updateState.status === 'upToDate' && (
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          {i18n.t('settings.updates_up_to_date', {
                            version: updateState.currentVersion,
                          })}
                        </p>
                      )}

                      {updateState.status === 'available' && (
                        <div className="space-y-2 rounded-2xl border border-blue-200 bg-blue-50/70 p-3 text-blue-950 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-100">
                          <div className="text-xs font-semibold">
                            {i18n.t('settings.updates_available_title', {
                              version: updateState.release.versionName,
                            })}
                          </div>
                          <ReleaseChangelogBlock
                            release={updateState.release}
                            i18n={i18n}
                            initiallyCollapsed={false}
                            previewBulletLimit={4}
                          />
                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onDownloadUpdate(updateState.release)}
                              className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>{i18n.t('settings.updates_download_apk_btn')}</span>
                            </button>
                            <a
                              href={updateState.release.htmlUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex min-h-[38px] items-center justify-center rounded-xl border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-900 hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-100"
                            >
                              {i18n.t('settings.updates_github_btn')}
                            </a>
                          </div>
                        </div>
                      )}

                      {updateState.status === 'downloading' && (
                        <div className="space-y-2">
                          <div className="text-xs text-slate-700 tabular-nums dark:text-slate-300">
                            {i18n.t('settings.updates_downloading', {
                              version: updateState.release.versionName,
                              percent: `${updateState.progressPercent} %`,
                              size: `${formatMb(updateState.downloadedBytes)} / ${formatMb(updateState.totalBytes)}`,
                            })}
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
                            {i18n.t('settings.updates_cancel_download')}
                          </button>
                        </div>
                      )}

                      {updateState.status === 'readyToInstall' && (
                        <div className="space-y-2">
                          {updateState.release.changelogLines &&
                            updateState.release.changelogLines.length > 0 && (
                              <div className="text-slate-800 dark:text-slate-200">
                                <ReleaseChangelogBlock
                                  release={updateState.release}
                                  i18n={i18n}
                                  initiallyCollapsed={true}
                                  previewBulletLimit={4}
                                />
                              </div>
                            )}
                          <button
                            type="button"
                            onClick={onInstallUpdate}
                            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>
                              {i18n.t('settings.updates_install_version', {
                                version: updateState.release.versionName,
                              })}
                            </span>
                          </button>
                        </div>
                      )}

                      {updateState.status === 'error' && (
                        <p className="text-xs text-red-600 dark:text-red-400">
                          {updateState.message}
                        </p>
                      )}

                      {updateState.status !== 'downloading' &&
                        updateState.status !== 'checking' && (
                          <button
                            type="button"
                            onClick={onCheckForUpdates}
                            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                          >
                            <RefreshCw className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                            <span>{i18n.t('settings.updates_check_btn')}</span>
                          </button>
                        )}
                    </div>

                    {/* Collapsible Quick Guide + Replay Tutorial */}
                    <div className="space-y-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setShowGuideExpanded((prev) => !prev)}
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                            <BookOpen className="h-4 w-4 text-slate-500" aria-hidden="true" />
                            <span>{i18n.t('settings.guide_title')}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {i18n.t('settings.guide_subtitle')}
                          </p>
                        </div>
                        {showGuideExpanded ? (
                          <ChevronUp
                            className="h-4.5 w-4.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronDown
                            className="h-4.5 w-4.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {showGuideExpanded && (
                        <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {i18n
                            .t('settings.guide_bullets')
                            .split('\n')
                            .map((line, index) => (
                              <li key={index}>{line}</li>
                            ))}
                        </ul>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          closeSettings();
                          onOpenTutorial();
                        }}
                        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                        <span>{i18n.t('settings.replay_tutorial_btn')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          closeSettings();
                          onOpenPermissionsDialog();
                        }}
                        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                        <span>{i18n.t('settings.open_permissions_btn')}</span>
                      </button>
                    </div>

                    {/* GitHub Link & Version */}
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
                      <p className="text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                        {i18n.t('settings.version_footer', { version: installedAppVersion })}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Dialog: Backup Import Preview & Replace/Merge Mode Picker */}
      {pendingBackupImport && (() => {
        const { summary } = pendingBackupImport;
        const formattedDate = new Intl.DateTimeFormat(i18n.dateLocale, {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(summary.exportedAt));

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="backup-import-title"
            onClick={onDismissPendingBackupImport}
            className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88%] w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            >
              <h3
                id="backup-import-title"
                className="text-lg font-semibold text-slate-900 dark:text-slate-50"
              >
                {i18n.t('backup.preview_title')}
              </h3>

              <div className="mt-2 space-y-0.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {i18n.t('backup.preview_meta', {
                    date: formattedDate,
                    version: summary.appVersion,
                  })}
                </div>
                <div className="text-xs font-medium text-slate-900 tabular-nums dark:text-slate-100">
                  {i18n.t('backup.inventory_counts', {
                    homes: summary.homeCount,
                    items: summary.itemCount,
                    tags: summary.nfcTagCount,
                    wifis: summary.wifiCount,
                  })}
                </div>
              </div>

              <div className="mt-3 space-y-2.5 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => setBackupImportMode('replace')}
                  className={`flex min-h-[52px] w-full items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors ${
                    backupImportMode === 'replace'
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                      backupImportMode === 'replace'
                        ? 'border-blue-700 dark:border-blue-400'
                        : 'border-slate-400 dark:border-slate-500'
                    }`}
                  >
                    {backupImportMode === 'replace' && (
                      <span className="h-2 w-2 rounded-full bg-blue-700 dark:bg-blue-400" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {i18n.t('backup.mode_replace_title')}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {i18n.t('backup.mode_replace_desc')}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBackupImportMode('merge')}
                  className={`flex min-h-[52px] w-full items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors ${
                    backupImportMode === 'merge'
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                      backupImportMode === 'merge'
                        ? 'border-blue-700 dark:border-blue-400'
                        : 'border-slate-400 dark:border-slate-500'
                    }`}
                  >
                    {backupImportMode === 'merge' && (
                      <span className="h-2 w-2 rounded-full bg-blue-700 dark:bg-blue-400" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {i18n.t('backup.mode_merge_title')}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {i18n.t('backup.mode_merge_desc')}
                    </span>
                  </span>
                </button>

                {backupImportMode === 'merge' && (
                  <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60">
                    <input
                      type="checkbox"
                      checked={mergeApplySettings}
                      onChange={(e) => setMergeApplySettings(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span className="leading-snug">{i18n.t('backup.merge_apply_settings')}</span>
                  </label>
                )}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onDismissPendingBackupImport}
                  className="min-h-[40px] rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {i18n.t('dialog.cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => onConfirmBackupImport(backupImportMode, mergeApplySettings)}
                  className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {backupImportMode === 'replace'
                    ? i18n.t('backup.confirm_replace_btn')
                    : i18n.t('backup.confirm_merge_btn')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal: Compact 5-Step Onboarding Tutorial (only triggered via button in Web preview; auto-opens on first launch in Android app) */}
      {showTutorial && (() => {
        const currentStep = TUTORIAL_STEP_DEFS[tutorialStepIndex];
        const StepIcon = currentStep.icon;
        const isFirstStep = tutorialStepIndex === 0;
        const isLastStep = tutorialStepIndex === TUTORIAL_STEP_DEFS.length - 1;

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
                  {i18n.t('tutorial.step_counter', {
                    step: tutorialStepIndex + 1,
                    steps: TUTORIAL_STEP_DEFS.length,
                  })}
                </span>
                <button
                  type="button"
                  onClick={onCloseTutorial}
                  className="min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50"
                >
                  {i18n.t('tutorial.skip')}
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
                  {i18n.t(currentStep.titleKey)}
                </h3>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {i18n.t(currentStep.descKey)}
                </p>
              </div>

              {/* 5-segment progress indicator */}
              <div className="mt-6 flex items-center gap-1.5" aria-hidden="true">
                {TUTORIAL_STEP_DEFS.map((step, index) => (
                  <div
                    key={step.titleKey}
                    className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                      index <= tutorialStepIndex
                        ? 'bg-blue-700 dark:bg-blue-500'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </div>

              {/* Action row: Back + Next / Get started */}
              <div className="mt-5 flex items-center justify-between gap-2">
                {!isFirstStep ? (
                  <button
                    type="button"
                    onClick={() => setTutorialStepIndex((prev) => Math.max(0, prev - 1))}
                    className="min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {i18n.t('tutorial.back')}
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
                        Math.min(TUTORIAL_STEP_DEFS.length - 1, prev + 1)
                      );
                    }
                  }}
                  className="min-h-[40px] rounded-full bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {isLastStep ? i18n.t('tutorial.done') : i18n.t('tutorial.next')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Material 3 Permission Overview Dialog (Initial + One-time Next Launch + Manual) */}
      {activePermissionPromptMode && !showTutorial && (() => {
        const visibleIds =
          activePermissionPromptMode === 'follow_up'
            ? followUpPermissionIds
            : (['location', 'background', 'updates'] as const);

        const isPermGranted = (id: 'location' | 'background' | 'updates') =>
          id === 'location'
            ? permissions.fineLocationGranted
            : id === 'background'
              ? permissions.backgroundLocationGranted
              : permissions.installPackagesGranted;

        const triggerPermRequest = (id: 'location' | 'background' | 'updates') => {
          if (id === 'background' && !permissions.fineLocationGranted) {
            setSimSystemPromptTarget('location');
            return;
          }
          setSimSystemPromptTarget(id);
        };

        const nextPending = visibleIds.find((id) => !isPermGranted(id)) ?? null;
        const allVisibleGranted = nextPending === null;

        const titleText =
          activePermissionPromptMode === 'initial'
            ? i18n.t('permissions.initial_title')
            : activePermissionPromptMode === 'follow_up'
              ? i18n.t('permissions.followup_title')
              : i18n.t('permissions.manual_title');
        const subtitleText =
          activePermissionPromptMode === 'initial'
            ? i18n.t('permissions.initial_subtitle')
            : activePermissionPromptMode === 'follow_up'
              ? i18n.t('permissions.followup_subtitle')
              : i18n.t('permissions.manual_subtitle');

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="permission-onboarding-title"
            className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          >
            <div className="flex max-h-[88%] w-full max-w-sm flex-col overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
              <div className="px-5 pt-5 pb-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3
                    id="permission-onboarding-title"
                    className="text-base font-semibold leading-snug text-slate-900 dark:text-slate-50"
                  >
                    {titleText}
                  </h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {subtitleText}
                </p>
              </div>

              <div className="divide-y divide-slate-100 overflow-y-auto border-y border-slate-100 px-5 dark:divide-slate-800 dark:border-slate-800">
                {visibleIds.map((permId) => {
                  const granted = isPermGranted(permId);
                  const needsFgFirst = permId === 'background' && !permissions.fineLocationGranted;
                  const PermIcon =
                    permId === 'location'
                      ? Wifi
                      : permId === 'background'
                        ? needsFgFirst
                          ? LocateFixed
                          : Clock
                        : Download;
                  const rowTitle =
                    permId === 'location'
                      ? i18n.t('permissions.location_title')
                      : permId === 'background'
                        ? i18n.t('permissions.bg_location_title')
                        : i18n.t('permissions.updates_title');
                  const rowDesc =
                    permId === 'location'
                      ? i18n.t('permissions.location_desc')
                      : permId === 'background'
                        ? i18n.t('permissions.bg_location_desc')
                        : i18n.t('permissions.updates_desc');
                  const statusLabel = granted
                    ? i18n.t('permissions.status_granted')
                    : needsFgFirst
                      ? i18n.t('permissions.bg_location_requires_fg')
                      : i18n.t('permissions.status_pending');

                  return (
                    <div key={permId} className="space-y-2 py-3.5">
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                            granted
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {granted ? (
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <PermIcon className="h-4 w-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {rowTitle}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                            {rowDesc}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pl-12">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                            granted
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {granted && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                          <span>{statusLabel}</span>
                        </span>

                        {!granted && (
                          <button
                            type="button"
                            onClick={() => triggerPermRequest(permId)}
                            className="min-h-[34px] shrink-0 whitespace-nowrap rounded-full border border-slate-300 bg-white px-3.5 py-1 text-[11px] font-semibold text-blue-700 transition-colors hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-blue-950/50"
                          >
                            {i18n.t('permissions.grant_btn')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {allVisibleGranted && (
                  <p className="py-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {i18n.t('permissions.all_granted_note')}
                  </p>
                )}
              </div>

              {/* Simulated Android System Permission Prompt inside preview */}
              {simSystemPromptTarget && (
                <div className="border-b border-blue-100 bg-blue-50/80 px-5 py-3 dark:border-blue-900/60 dark:bg-blue-950/40">
                  <div className="text-[11px] font-semibold text-blue-900 dark:text-blue-200">
                    {i18n.t('permissions.sim_system_title')}:{' '}
                    {simSystemPromptTarget === 'location'
                      ? i18n.t('permissions.location_title')
                      : simSystemPromptTarget === 'background'
                        ? i18n.t('permissions.bg_location_title')
                        : i18n.t('permissions.updates_title')}
                  </div>
                  <div className="mt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSimSystemPromptTarget(null)}
                      className="min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {i18n.t('permissions.sim_system_deny')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (simSystemPromptTarget === 'location') {
                          onUpdatePermissions({
                            ...permissions,
                            fineLocationGranted: true,
                            nearbyWifiGranted: true,
                          });
                        } else if (simSystemPromptTarget === 'background') {
                          onUpdatePermissions({
                            ...permissions,
                            fineLocationGranted: true,
                            backgroundLocationGranted: true,
                            nearbyWifiGranted: true,
                          });
                        } else {
                          onUpdatePermissions({
                            ...permissions,
                            installPackagesGranted: true,
                          });
                        }
                        setSimSystemPromptTarget(null);
                      }}
                      className="min-h-[34px] rounded-full bg-blue-700 px-3.5 py-1 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      {i18n.t('permissions.sim_system_allow')}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 px-5 py-3.5">
                {!allVisibleGranted ? (
                  <button
                    type="button"
                    onClick={onDismissPermissionPrompt}
                    className="min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {i18n.t('permissions.later_btn')}
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (nextPending) {
                      triggerPermRequest(nextPending);
                    } else {
                      onDismissPermissionPrompt();
                    }
                  }}
                  className="min-h-[40px] whitespace-nowrap rounded-full bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {allVisibleGranted
                    ? i18n.t('permissions.done_btn')
                    : i18n.t('permissions.grant_next_btn')}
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

function slicePreviewChangelogLines(
  lines: ReleaseChangelogLine[],
  bulletLimit: number
): ReleaseChangelogLine[] {
  const sliced: ReleaseChangelogLine[] = [];
  let bulletsSeen = 0;
  for (const line of lines) {
    if (line.isSectionHeader) {
      if (bulletsSeen >= bulletLimit) break;
      sliced.push(line);
    } else {
      if (bulletsSeen >= bulletLimit) break;
      sliced.push(line);
      bulletsSeen += 1;
    }
  }
  while (sliced.length > 0 && sliced[sliced.length - 1].isSectionHeader) {
    sliced.pop();
  }
  return sliced;
}

interface ReleaseChangelogBlockProps {
  release: ReleaseUpdateInfo;
  i18n: AppTranslator;
  initiallyCollapsed?: boolean;
  previewBulletLimit?: number;
}

function ReleaseChangelogBlock({
  release,
  i18n,
  initiallyCollapsed = false,
  previewBulletLimit = 3,
}: ReleaseChangelogBlockProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    setIsExpanded(false);
  }, [release.versionName, initiallyCollapsed]);

  const lines: ReleaseChangelogLine[] =
    release.changelogLines && release.changelogLines.length > 0
      ? release.changelogLines
      : release.releaseNotes.trim()
        ? [{ text: release.releaseNotes, isSectionHeader: false }]
        : [];

  if (lines.length === 0) return null;

  const totalBullets = lines.filter((line) => !line.isSectionHeader).length;
  const hasOverflow = totalBullets > previewBulletLimit;
  const visibleLines =
    isExpanded || !hasOverflow ? lines : slicePreviewChangelogLines(lines, previewBulletLimit);

  const renderEntries = (entries: ReleaseChangelogLine[]) => (
    <div className="space-y-1">
      {entries.map((entry, idx) =>
        entry.isSectionHeader ? (
          <div
            key={`${entry.text}-${idx}`}
            className={`text-[10px] font-semibold tracking-wide uppercase opacity-75 ${
              idx > 0 ? 'pt-1' : ''
            }`}
          >
            {entry.text}
          </div>
        ) : (
          <div
            key={`${entry.text}-${idx}`}
            className="flex items-start gap-1.5 text-[11px] leading-relaxed opacity-90"
          >
            <span className="shrink-0 font-bold opacity-75" aria-hidden="true">
              •
            </span>
            <span className="min-w-0 flex-1">{entry.text}</span>
          </div>
        )
      )}
    </div>
  );

  return (
    <div className="mt-2.5 space-y-1.5 border-t border-current/15 pt-2">
      {initiallyCollapsed ? (
        <>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            className="flex w-full items-center justify-between gap-2 py-0.5 text-left text-[11px] font-semibold opacity-95 hover:opacity-100"
          >
            <span>
              {isExpanded
                ? i18n.t('update.changelog_toggle_hide')
                : i18n.t('update.changelog_toggle_show')}
            </span>
            {isExpanded ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
          {isExpanded && renderEntries(lines)}
        </>
      ) : (
        <>
          <div className="text-[11px] font-semibold">
            {i18n.t('update.changelog_header', { version: release.versionName })}
          </div>
          {renderEntries(visibleLines)}
          {hasOverflow && (
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-expanded={isExpanded}
              className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold opacity-95 hover:underline"
            >
              <span>
                {isExpanded
                  ? i18n.t('update.changelog_show_less')
                  : i18n.t('update.changelog_show_more', { count: totalBullets })}
              </span>
              {isExpanded ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>
          )}
        </>
      )}
    </div>
  );
}

