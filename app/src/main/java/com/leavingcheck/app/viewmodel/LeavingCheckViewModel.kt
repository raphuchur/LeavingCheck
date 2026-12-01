package com.leavingcheck.app.viewmodel

import android.content.Intent
import android.nfc.Tag
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.leavingcheck.app.BuildConfig
import com.leavingcheck.app.data.AppSettingsState
import com.leavingcheck.app.data.AppThemeMode
import com.leavingcheck.app.data.AutoResetEvent
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.data.DEFAULT_HOME_ID
import com.leavingcheck.app.data.DEFAULT_HOME_SHARE_KEY
import com.leavingcheck.app.data.HomeProfile
import com.leavingcheck.app.data.LeavingCheckRepository
import com.leavingcheck.app.data.NfcScanResult
import com.leavingcheck.app.data.WifiEvaluationOutcome
import com.leavingcheck.app.nfc.LeavingCheckNfcPayload
import com.leavingcheck.app.nfc.NfcTagWriter
import com.leavingcheck.app.nfc.NfcWriteResult
import com.leavingcheck.app.update.AppUpdateManager
import com.leavingcheck.app.update.AppUpdateStatus
import com.leavingcheck.app.update.ReleaseUpdateInfo
import com.leavingcheck.app.update.UpdateCheckResult
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

sealed interface NfcWriteStatus {
    data object Idle : NfcWriteStatus
    data class ReadyToWrite(val targetItem: CheckItem, val homeName: String) : NfcWriteStatus
    data class Writing(val targetItem: CheckItem, val homeName: String) : NfcWriteStatus
    data class Success(
        val itemTitle: String,
        val homeName: String,
        val tagUidHex: String?,
        val byteCount: Int
    ) : NfcWriteStatus

    data class Error(
        val targetItem: CheckItem,
        val homeName: String,
        val message: String
    ) : NfcWriteStatus
}

sealed interface UpdateInstallAction {
    data class LaunchInstaller(val intent: Intent) : UpdateInstallAction
    data class OpenUnknownSourcesSettings(val intent: Intent) : UpdateInstallAction
}

data class LeavingCheckUiState(
    val homes: List<HomeProfile> = listOf(
        HomeProfile(
            id = DEFAULT_HOME_ID,
            shareKey = DEFAULT_HOME_SHARE_KEY,
            name = "Mein Zuhause"
        )
    ),
    val allItems: List<CheckItem> = emptyList(),
    val settings: AppSettingsState = AppSettingsState(),
    val pendingNewNfcItem: CheckItem? = null,
    val nfcWriteStatus: NfcWriteStatus = NfcWriteStatus.Idle,
    val isLoaded: Boolean = false,
    val showTutorialReplay: Boolean = false,
    val updateStatus: AppUpdateStatus = AppUpdateStatus.Idle
) {
    val activeHome: HomeProfile
        get() = homes.firstOrNull { it.id == settings.activeHomeId } ?: homes.first()

    val items: List<CheckItem>
        get() = allItems.filter { it.homeId == activeHome.id }

    val totalCount: Int get() = items.size
    val checkedCount: Int get() = items.count { it.isChecked }
    val remainingCount: Int get() = totalCount - checkedCount
    val allChecked: Boolean get() = totalCount > 0 && remainingCount == 0
    val isNfcWriteModeActive: Boolean
        get() = nfcWriteStatus is NfcWriteStatus.ReadyToWrite || nfcWriteStatus is NfcWriteStatus.Writing
    val shouldShowTutorial: Boolean
        get() = (isLoaded && !settings.hasCompletedOnboarding) || showTutorialReplay
    val shouldShowUpdateBanner: Boolean
        get() = when (val status = updateStatus) {
            is AppUpdateStatus.UpdateAvailable ->
                settings.dismissedUpdateVersion != status.release.versionName
            is AppUpdateStatus.Downloading,
            is AppUpdateStatus.ReadyToInstall -> true
            else -> false
        }
}

class LeavingCheckViewModel(
    private val repository: LeavingCheckRepository,
    private val updateManager: AppUpdateManager
) : ViewModel() {

    private val pendingNewNfcItem = MutableStateFlow<CheckItem?>(null)
    private val nfcWriteStatus = MutableStateFlow<NfcWriteStatus>(NfcWriteStatus.Idle)
    private val showTutorialReplay = MutableStateFlow(false)
    private val updateStatus = MutableStateFlow<AppUpdateStatus>(AppUpdateStatus.Idle)

    private var hasAttemptedStartupUpdateCheck = false
    private var downloadJob: Job? = null

    private val _snackbarMessages = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val snackbarMessages: SharedFlow<String> = _snackbarMessages.asSharedFlow()

    private val _installActions = MutableSharedFlow<UpdateInstallAction>(extraBufferCapacity = 2)
    val installActions: SharedFlow<UpdateInstallAction> = _installActions.asSharedFlow()

    val uiState: StateFlow<LeavingCheckUiState> = combine(
        repository.dataFlow,
        pendingNewNfcItem,
        nfcWriteStatus,
        showTutorialReplay,
        updateStatus
    ) { persisted, pendingNfc, writeStatus, tutorialReplay, currentUpdateStatus ->
        LeavingCheckUiState(
            homes = persisted.homes,
            allItems = persisted.items,
            settings = persisted.settings,
            pendingNewNfcItem = pendingNfc,
            nfcWriteStatus = writeStatus,
            isLoaded = true,
            showTutorialReplay = tutorialReplay,
            updateStatus = currentUpdateStatus
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = LeavingCheckUiState()
    )

    fun onSelectHome(homeId: String) {
        nfcWriteStatus.value = NfcWriteStatus.Idle
        viewModelScope.launch { repository.selectActiveHome(homeId) }
    }

    fun onAddHome(name: String, initialWifiSsid: String?, addStarterItems: Boolean = true) {
        viewModelScope.launch {
            val created = repository.addHome(name, initialWifiSsid, addStarterItems)
            if (created != null) {
                _snackbarMessages.tryEmit("Zuhause „${created.name}“ angelegt")
            }
        }
    }

    fun onRenameHome(homeId: String, newName: String) {
        viewModelScope.launch {
            repository.renameHome(homeId, newName)
            _snackbarMessages.tryEmit("Zuhause umbenannt")
        }
    }

    fun onDeleteHome(homeId: String) {
        viewModelScope.launch {
            val deleted = repository.deleteHome(homeId)
            if (deleted) {
                nfcWriteStatus.value = NfcWriteStatus.Idle
                _snackbarMessages.tryEmit("Zuhause entfernt")
            } else {
                _snackbarMessages.tryEmit("Mindestens ein Zuhause muss bestehen bleiben")
            }
        }
    }

    fun onAddWifiSsidToHome(homeId: String, ssid: String) {
        viewModelScope.launch {
            val clean = ssid.trim()
            if (repository.addWifiSsidToHome(homeId, clean)) {
                _snackbarMessages.tryEmit("WLAN „$clean“ gespeichert")
            }
        }
    }

    fun onRemoveWifiSsidFromHome(homeId: String, ssid: String) {
        viewModelScope.launch {
            repository.removeWifiSsidFromHome(homeId, ssid)
            _snackbarMessages.tryEmit("WLAN „$ssid“ entfernt")
        }
    }

    fun onToggleItem(id: String) {
        viewModelScope.launch { repository.toggleItem(id) }
    }

    fun onAddItem(title: String) {
        val activeHomeId = uiState.value.activeHome.id
        viewModelScope.launch { repository.addItem(title, activeHomeId) }
    }

    fun onRenameItem(id: String, newTitle: String) {
        viewModelScope.launch { repository.renameItem(id, newTitle) }
    }

    fun onDeleteItem(id: String) {
        val currentWrite = nfcWriteStatus.value
        if (currentWrite is NfcWriteStatus.ReadyToWrite && currentWrite.targetItem.id == id) {
            nfcWriteStatus.value = NfcWriteStatus.Idle
        }
        viewModelScope.launch { repository.deleteItem(id) }
    }

    fun onUnlinkNfcTag(id: String) {
        viewModelScope.launch {
            repository.unlinkNfcTag(id)
            _snackbarMessages.tryEmit("NFC-Verknüpfung entfernt")
        }
    }

    fun onManualReset() {
        val activeHome = uiState.value.activeHome
        viewModelScope.launch {
            repository.resetChecksForHome(activeHome.id)
            _snackbarMessages.tryEmit("Checkliste „${activeHome.name}“ zurückgesetzt")
        }
    }

    fun onStartNfcWrite(item: CheckItem) {
        val homeName = uiState.value.homes.firstOrNull { it.id == item.homeId }?.name
            ?: uiState.value.activeHome.name
        nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(item, homeName)
    }

    fun onCreateItemAndStartNfcWrite(title: String) {
        val activeHome = uiState.value.activeHome
        viewModelScope.launch {
            val created = repository.addItemAndReturn(title, activeHome.id) ?: return@launch
            nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(created, activeHome.name)
        }
    }

    fun onCancelNfcWrite() {
        nfcWriteStatus.value = NfcWriteStatus.Idle
    }

    fun onNfcTagDetectedForWrite(
        tag: Tag,
        packageName: String,
        onHapticTrigger: () -> Unit
    ) {
        val current = nfcWriteStatus.value
        val (targetItem, targetHomeName) = when (current) {
            is NfcWriteStatus.ReadyToWrite -> current.targetItem to current.homeName
            is NfcWriteStatus.Error -> current.targetItem to current.homeName
            else -> return
        }
        val targetHome = uiState.value.homes.firstOrNull { it.id == targetItem.homeId }
            ?: uiState.value.activeHome

        nfcWriteStatus.value = NfcWriteStatus.Writing(targetItem, targetHomeName)
        viewModelScope.launch {
            when (
                val result = NfcTagWriter.writeCheckItemTag(
                    tag = tag,
                    itemId = targetItem.id,
                    itemTitle = targetItem.title,
                    homeShareKey = targetHome.shareKey,
                    homeName = targetHome.name,
                    packageName = packageName
                )
            ) {
                is NfcWriteResult.Success -> {
                    repository.linkNfcTagToItem(targetItem.id, result.tagUidHex)
                    onHapticTrigger()
                    nfcWriteStatus.value = NfcWriteStatus.Success(
                        itemTitle = targetItem.title,
                        homeName = targetHome.name,
                        tagUidHex = result.tagUidHex,
                        byteCount = result.byteCount
                    )
                    _snackbarMessages.tryEmit(
                        "✓ NFC-Sticker für „${targetItem.title}“ (${targetHome.name}) beschrieben"
                    )
                }

                is NfcWriteResult.Error -> {
                    nfcWriteStatus.value = NfcWriteStatus.Error(
                        targetItem = targetItem,
                        homeName = targetHomeName,
                        message = result.message
                    )
                }
            }
        }
    }

    fun onNfcTagScanned(
        tagUidHex: String?,
        payload: LeavingCheckNfcPayload? = null,
        onHapticTrigger: () -> Unit
    ) {
        viewModelScope.launch {
            when (val result = repository.handleNfcTagScanned(tagUidHex, payload)) {
                is NfcScanResult.CheckedExisting -> {
                    onHapticTrigger()
                    val homeSuffix = if (result.switchedHome || uiState.value.homes.size > 1) {
                        " (${result.home.name})"
                    } else {
                        ""
                    }
                    _snackbarMessages.tryEmit("✓ ${result.item.title}$homeSuffix per NFC bestätigt")
                }

                is NfcScanResult.CreatedFromSharedTag -> {
                    onHapticTrigger()
                    val detail = if (result.createdHome) {
                        "Zuhause „${result.home.name}“ & „${result.item.title}“ übernommen und bestätigt"
                    } else {
                        "„${result.item.title}“ (${result.home.name}) übernommen & bestätigt"
                    }
                    _snackbarMessages.tryEmit("✓ $detail")
                }

                is NfcScanResult.CreatedNew -> {
                    onHapticTrigger()
                    pendingNewNfcItem.value = result.item
                }

                null -> {
                    _snackbarMessages.tryEmit("NFC-Tag konnte keinem Prüfpunkt zugeordnet werden")
                }
            }
        }
    }

    fun onConfirmNewNfcItemName(title: String) {
        val pending = pendingNewNfcItem.value ?: return
        pendingNewNfcItem.value = null
        val trimmed = title.trim()
        if (trimmed.isNotEmpty()) {
            viewModelScope.launch {
                repository.renameItem(pending.id, trimmed)
                _snackbarMessages.tryEmit("✓ $trimmed per NFC angelegt & bestätigt")
            }
        } else {
            _snackbarMessages.tryEmit("✓ ${pending.title} per NFC angelegt")
        }
    }

    fun onDismissNewNfcItemDialog() {
        val pending = pendingNewNfcItem.value ?: return
        pendingNewNfcItem.value = null
        _snackbarMessages.tryEmit("✓ ${pending.title} automatisch gespeichert")
    }

    fun onToggleHomeWifiReset(enabled: Boolean) {
        viewModelScope.launch { repository.setHomeWifiResetEnabled(enabled) }
    }

    fun onSelectMinAwayMinutes(minutes: Int) {
        viewModelScope.launch { repository.setMinAwayMinutesForReset(minutes) }
    }

    fun onUpdateDailyTimeReset(enabled: Boolean, timeHHmm: String? = null) {
        viewModelScope.launch { repository.setDailyTimeReset(enabled, timeHHmm) }
    }

    fun onSelectThemeMode(mode: AppThemeMode) {
        viewModelScope.launch { repository.setThemeMode(mode) }
    }

    fun onOpenTutorial() {
        showTutorialReplay.value = true
    }

    fun onCompleteOnboarding() {
        showTutorialReplay.value = false
        viewModelScope.launch { repository.markOnboardingCompleted() }
    }

    fun onToggleAutoUpdateCheck(enabled: Boolean) {
        viewModelScope.launch { repository.setAutoUpdateCheckEnabled(enabled) }
    }

    fun onMaybeCheckUpdatesOnStartup() {
        val state = uiState.value
        if (!state.isLoaded || hasAttemptedStartupUpdateCheck) return
        hasAttemptedStartupUpdateCheck = true

        viewModelScope.launch {
            updateManager.cleanupUnusedApks(BuildConfig.VERSION_NAME)
            if (!state.settings.autoUpdateCheckEnabled) return@launch

            val lastCheck = state.settings.lastUpdateCheckTimestamp ?: 0L
            val elapsed = System.currentTimeMillis() - lastCheck
            if (elapsed < AppUpdateManager.AUTO_CHECK_INTERVAL_MS) return@launch

            performUpdateCheck(manual = false)
        }
    }

    fun onCheckForUpdatesManual() {
        if (updateStatus.value is AppUpdateStatus.Checking ||
            updateStatus.value is AppUpdateStatus.Downloading
        ) {
            return
        }
        viewModelScope.launch {
            updateManager.cleanupUnusedApks(BuildConfig.VERSION_NAME)
            performUpdateCheck(manual = true)
        }
    }

    private suspend fun performUpdateCheck(manual: Boolean) {
        if (manual) {
            updateStatus.value = AppUpdateStatus.Checking
        }

        when (val result = updateManager.checkLatestRelease(BuildConfig.VERSION_NAME)) {
            is UpdateCheckResult.Available -> {
                repository.recordUpdateCheckTimestamp()
                val cachedApk = updateManager.findValidCachedApk(result.release.versionName)
                updateStatus.value = if (cachedApk != null) {
                    AppUpdateStatus.ReadyToInstall(
                        release = result.release,
                        apkFilePath = cachedApk.absolutePath,
                        needsInstallPermission = !updateManager.canRequestPackageInstalls()
                    )
                } else {
                    AppUpdateStatus.UpdateAvailable(result.release)
                }
            }

            is UpdateCheckResult.UpToDate -> {
                repository.recordUpdateCheckTimestamp()
                updateManager.clearAllCachedApks()
                if (manual) {
                    updateStatus.value = AppUpdateStatus.UpToDate(BuildConfig.VERSION_NAME)
                }
            }

            is UpdateCheckResult.Failure -> {
                if (manual) {
                    updateStatus.value = AppUpdateStatus.Error(result.message)
                }
            }
        }
    }

    fun onStartApkDownload(release: ReleaseUpdateInfo) {
        val existing = updateManager.findValidCachedApk(release.versionName)
        if (existing != null) {
            updateStatus.value = AppUpdateStatus.ReadyToInstall(
                release = release,
                apkFilePath = existing.absolutePath,
                needsInstallPermission = !updateManager.canRequestPackageInstalls()
            )
            onLaunchApkInstall()
            return
        }

        downloadJob?.cancel()
        downloadJob = viewModelScope.launch {
            updateStatus.value = AppUpdateStatus.Downloading(
                release = release,
                downloadedBytes = 0L,
                totalBytes = release.apkSizeBytes,
                progressPercent = 0
            )
            try {
                val downloadResult = updateManager.downloadApk(
                    release = release,
                    installedVersionName = BuildConfig.VERSION_NAME
                ) { downloaded, total, percent ->
                    updateStatus.value = AppUpdateStatus.Downloading(
                        release = release,
                        downloadedBytes = downloaded,
                        totalBytes = total,
                        progressPercent = percent
                    )
                }

                downloadResult.onSuccess { apkFile ->
                    val needsPermission = !updateManager.canRequestPackageInstalls()
                    updateStatus.value = AppUpdateStatus.ReadyToInstall(
                        release = release,
                        apkFilePath = apkFile.absolutePath,
                        needsInstallPermission = needsPermission
                    )
                    onLaunchApkInstall()
                }.onFailure { error ->
                    updateStatus.value = AppUpdateStatus.Error(
                        message = error.message ?: "APK-Download fehlgeschlagen.",
                        fallbackRelease = release
                    )
                }
            } catch (_: CancellationException) {
                updateManager.clearAllCachedApks()
                updateStatus.value = AppUpdateStatus.UpdateAvailable(release)
            }
        }
    }

    fun onCancelApkDownload() {
        downloadJob?.cancel()
        downloadJob = null
        val current = updateStatus.value
        viewModelScope.launch {
            updateManager.clearAllCachedApks()
            if (current is AppUpdateStatus.Downloading) {
                updateStatus.value = AppUpdateStatus.UpdateAvailable(current.release)
            }
            _snackbarMessages.tryEmit("Download abgebrochen – temporäre Datei entfernt")
        }
    }

    fun onLaunchApkInstall() {
        val ready = updateStatus.value as? AppUpdateStatus.ReadyToInstall ?: return
        if (!updateManager.canRequestPackageInstalls()) {
            updateStatus.value = ready.copy(needsInstallPermission = true)
            _installActions.tryEmit(
                UpdateInstallAction.OpenUnknownSourcesSettings(
                    updateManager.createUnknownSourcesSettingsIntent()
                )
            )
            _snackbarMessages.tryEmit(
                "Bitte „Aus dieser Quelle zulassen“ aktivieren und danach auf „Jetzt installieren“ tippen"
            )
            return
        }

        val installIntent = updateManager.createInstallApkIntent(ready.apkFilePath)
        if (installIntent == null) {
            updateStatus.value = AppUpdateStatus.UpdateAvailable(ready.release)
            _snackbarMessages.tryEmit("APK-Datei nicht mehr im Cache – bitte erneut laden")
            return
        }

        updateStatus.value = ready.copy(needsInstallPermission = false)
        _installActions.tryEmit(UpdateInstallAction.LaunchInstaller(installIntent))
    }

    fun onDismissUpdateBanner(versionName: String) {
        downloadJob?.cancel()
        downloadJob = null
        viewModelScope.launch {
            repository.setDismissedUpdateVersion(versionName)
            val deleted = updateManager.clearAllCachedApks()
            val current = updateStatus.value
            if (current is AppUpdateStatus.ReadyToInstall || current is AppUpdateStatus.Downloading) {
                val rel = when (current) {
                    is AppUpdateStatus.ReadyToInstall -> current.release
                    is AppUpdateStatus.Downloading -> current.release
                    else -> null
                }
                if (rel != null) {
                    updateStatus.value = AppUpdateStatus.UpdateAvailable(rel)
                }
            }
            if (deleted > 0) {
                _snackbarMessages.tryEmit("Update ausgeblendet – ungenutzte APK aus Cache gelöscht")
            }
        }
    }

    fun onAppResumed() {
        val current = updateStatus.value
        if (current is AppUpdateStatus.ReadyToInstall && current.needsInstallPermission) {
            if (updateManager.canRequestPackageInstalls()) {
                updateStatus.value = current.copy(needsInstallPermission = false)
            }
        }
    }

    fun onWifiEvaluation(outcome: WifiEvaluationOutcome) {
        when (val event = outcome.resetEvent) {
            is AutoResetEvent.HomeWifiReturn -> {
                _snackbarMessages.tryEmit(
                    "Willkommen zurück in „${event.homeName}“ – Checkliste zurückgesetzt"
                )
            }

            is AutoResetEvent.DailyScheduledTime -> {
                _snackbarMessages.tryEmit("Täglicher Uhrzeit-Reset ausgeführt")
            }

            null -> {
                outcome.switchedHomeName?.let { homeName ->
                    _snackbarMessages.tryEmit("Per WLAN gewechselt zu „$homeName“")
                }
            }
        }
    }

    class Factory(
        private val repository: LeavingCheckRepository,
        private val updateManager: AppUpdateManager
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return LeavingCheckViewModel(repository, updateManager) as T
        }
    }
}
