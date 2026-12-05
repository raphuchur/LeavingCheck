import { useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { AndroidCodeExplorer } from './components/AndroidCodeExplorer';
import { ApkBuildGuide } from './components/ApkBuildGuide';
import { HardwareTestBench } from './components/HardwareTestBench';
import { MobilePreviewPhone } from './components/MobilePreviewPhone';
import { TopBar } from './components/TopBar';
import { useLeavingCheckState } from './hooks/useLeavingCheckState';
import { ActiveWorkspaceTab } from './types/leavingCheck';
import { downloadAndroidProjectZip } from './utils/exportAndroidZip';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveWorkspaceTab>('preview');
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [phoneHighlighted, setPhoneHighlighted] = useState<boolean>(false);

  const phoneContainerRef = useRef<HTMLDivElement | null>(null);
  const state = useLeavingCheckState();

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  const isDark =
    state.settings.themeMode === 'dark' ||
    (state.settings.themeMode === 'system' && systemPrefersDark);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const handleWidgetClick = () => {
    state.notifyWidgetOpenedApp();
    setPhoneHighlighted(true);
    phoneContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    window.setTimeout(() => setPhoneHighlighted(false), 1200);
  };

  const handleOpenTutorialFromBench = () => {
    state.openTutorial();
    setPhoneHighlighted(true);
    phoneContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    window.setTimeout(() => setPhoneHighlighted(false), 1200);
  };

  const handleSimulateFirstLaunchFromBench = () => {
    state.simulateFirstAppLaunch();
    setPhoneHighlighted(true);
    phoneContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    window.setTimeout(() => setPhoneHighlighted(false), 1200);
  };

  const handleSimulateNextLaunchFromBench = () => {
    state.simulateNextAppLaunch();
    setPhoneHighlighted(true);
    phoneContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    window.setTimeout(() => setPhoneHighlighted(false), 1200);
  };

  const handleSimulateUpdateFromBench = () => {
    state.simulateUpdateAvailable();
    setPhoneHighlighted(true);
    phoneContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    window.setTimeout(() => setPhoneHighlighted(false), 1200);
  };

  const handleDownloadZip = async () => {
    setIsExporting(true);
    setExportNotice(null);
    try {
      await downloadAndroidProjectZip();
      setExportNotice(
        'LeavingCheck-Android-Project.zip heruntergeladen – inkl. Homescreen-Widget & leavingCheck_<Version>.apk Build.'
      );
      window.setTimeout(() => setExportNotice(null), 5000);
    } catch {
      setExportNotice('ZIP-Export fehlgeschlagen. Bitte versuche es erneut.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onDownloadZip={handleDownloadZip}
        isExporting={isExporting}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Subtle workspace utility bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Kotlin · Jetpack Compose · Material 3
            </span>
            <span aria-hidden="true">·</span>
            <span>NFC Auto-Check</span>
            <span aria-hidden="true">·</span>
            <span>Heim-WLAN-Karenzzeit &amp; Uhrzeit-Reset</span>
            <span aria-hidden="true">·</span>
            <span>Homescreen-Widget (2×1–4×2)</span>
          </div>

          <button
            type="button"
            onClick={() => state.setThemeMode(isDark ? 'light' : 'dark')}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Heller Modus</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dunkler Modus</span>
              </>
            )}
          </button>
        </div>

        {exportNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100"
          >
            {exportNotice}
          </div>
        )}

        {activeTab === 'preview' && (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Left Column: Realistic Interactive LeavingCheck Material 3 App */}
            <div ref={phoneContainerRef} className="lg:col-span-5 xl:col-span-4">
              <MobilePreviewPhone
                homes={state.homes}
                activeHome={state.activeHome}
                items={state.items}
                allItems={state.allItems}
                settings={state.settings}
                simulatedCurrentSsid={state.simulatedCurrentSsid}
                permissions={state.permissions}
                onUpdatePermissions={state.setPermissions}
                pendingUnknownNfcTag={state.pendingUnknownNfcTag}
                pendingTagRewrite={state.pendingTagRewrite}
                pendingBackupImport={state.pendingBackupImport}
                nfcWriteState={state.nfcWriteState}
                nfcInspectState={state.nfcInspectState}
                snackbarMessage={state.snackbarMessage}
                isHighlighted={phoneHighlighted}
                onSelectHome={state.selectHome}
                onAddHome={state.addHome}
                onRenameHome={state.renameHome}
                onDeleteHome={state.deleteHome}
                onAddWifiSsidToHome={state.addWifiSsidToHome}
                onRemoveWifiSsidFromHome={state.removeWifiSsidFromHome}
                onToggleItem={state.toggleItem}
                onAddItem={state.addItem}
                onRenameItem={state.renameItem}
                onDeleteItem={state.deleteItem}
                onUnlinkNfcTag={state.unlinkNfcTag}
                onStartNfcWrite={state.startNfcWrite}
                onCreateItemAndStartNfcWrite={state.createItemAndStartNfcWrite}
                onCancelNfcWrite={state.cancelNfcWrite}
                onToggleNfcInspectMode={state.toggleNfcInspectMode}
                onStopNfcInspectMode={state.stopNfcInspectMode}
                onClearNfcInspectResult={state.clearNfcInspectResult}
                onManualReset={state.manualResetAll}
                onSelectHomeForUnknownTag={state.selectHomeForUnknownTag}
                onBackToHomeSelectForUnknownTag={state.backToHomeSelectForUnknownTag}
                onEquipExistingItemWithUnknownTag={state.equipExistingItemWithUnknownTag}
                onCreateNewItemWithUnknownTag={state.createNewItemWithUnknownTag}
                onConfirmDirectNewNfcItemName={state.confirmDirectNewNfcItemName}
                onDismissUnknownNfcTagDialog={state.dismissUnknownNfcTagDialog}
                onDismissPendingTagRewrite={state.dismissPendingTagRewrite}
                onSimulateRewriteTap={(uid) => state.handleNfcScan(uid, { fromClosedApp: false })}
                onToggleHomeWifiReset={state.toggleHomeWifiReset}
                onSelectMinAwayMinutes={state.setMinAwayMinutes}
                onUpdateDailyTimeReset={state.updateDailyTimeReset}
                onSelectThemeMode={state.setThemeMode}
                i18n={state.i18n}
                onSelectLanguage={state.setLanguageCode}
                onShareBackup={state.shareBackup}
                onSaveBackupFile={state.saveBackupFile}
                onImportBackupFileText={state.selectBackupFileText}
                onConfirmBackupImport={state.confirmBackupImport}
                onDismissPendingBackupImport={state.dismissPendingBackupImport}
                installedAppVersion={state.installedAppVersion}
                updateState={state.updateState}
                onToggleAutoUpdateCheck={state.toggleAutoUpdateCheck}
                onCheckForUpdates={state.checkForUpdatesManual}
                onDownloadUpdate={state.startApkDownload}
                onCancelUpdateDownload={state.cancelApkDownload}
                onInstallUpdate={state.launchApkInstall}
                onDismissUpdateBanner={state.dismissUpdateBanner}
                showTutorial={state.showTutorial}
                onOpenTutorial={state.openTutorial}
                onCloseTutorial={state.completeTutorial}
                activePermissionPromptMode={state.activePermissionPromptMode}
                onOpenPermissionsDialog={state.openPermissionsDialog}
                onDismissPermissionPrompt={state.dismissPermissionPrompt}
              />
            </div>

            {/* Right Column: Interactive Homescreen Widget & Hardware Test Bench */}
            <div className="lg:col-span-7 xl:col-span-8">
              <HardwareTestBench
                homes={state.homes}
                activeHome={state.activeHome}
                items={state.items}
                allItems={state.allItems}
                settings={state.settings}
                i18n={state.i18n}
                simulatedCurrentSsid={state.simulatedCurrentSsid}
                permissions={state.permissions}
                nfcWriteState={state.nfcWriteState}
                nfcInspectState={state.nfcInspectState}
                activityLog={state.activityLog}
                webNfcSupported={state.webNfcSupported}
                webNfcActive={state.webNfcActive}
                onWidgetClick={handleWidgetClick}
                onSimulateNfcScan={state.handleNfcScan}
                onInspectTagDetails={state.inspectTagDetails}
                onStartWebNfc={state.startWebNfcListener}
                onSwitchNetwork={state.switchSimulatedNetwork}
                onTriggerWorkManager={state.triggerWorkManagerCheck}
                onSimulateShortTrashTrip={state.simulateShortTrashTrip}
                onSimulateFullTripReturn={state.simulateFullTripReturn}
                onSimulateDailyReset={state.simulateDailyResetReached}
                onUpdatePermissions={state.setPermissions}
                onResetDemoData={state.resetDemoData}
                onOpenTutorial={handleOpenTutorialFromBench}
                onSimulateFirstLaunch={handleSimulateFirstLaunchFromBench}
                onSimulateNextLaunch={handleSimulateNextLaunchFromBench}
                installedAppVersion={state.installedAppVersion}
                cachedApkBytes={state.cachedApkBytes}
                onSimulateUpdateAvailable={handleSimulateUpdateFromBench}
                onSimulateUpdateUpToDate={state.simulateUpdateUpToDate}
                onSimulateUpdateOfflineError={state.simulateUpdateOfflineError}
              />
            </div>
          </div>
        )}

        {activeTab === 'code' && (
          <AndroidCodeExplorer
            onDownloadZip={handleDownloadZip}
            isExporting={isExporting}
          />
        )}

        {activeTab === 'apk' && (
          <ApkBuildGuide
            onDownloadZip={handleDownloadZip}
            isExporting={isExporting}
          />
        )}
      </main>
    </div>
  );
}
