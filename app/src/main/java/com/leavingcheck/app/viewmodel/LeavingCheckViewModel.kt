package com.leavingcheck.app.viewmodel

import android.content.Intent
import android.net.Uri
import android.nfc.NdefMessage
import android.nfc.Tag
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.leavingcheck.app.BuildConfig
import com.leavingcheck.app.data.AppSettingsState
import com.leavingcheck.app.data.AppThemeMode
import com.leavingcheck.app.data.AutoResetEvent
import com.leavingcheck.app.data.BackupCodec
import com.leavingcheck.app.data.BackupFileManager
import com.leavingcheck.app.data.BackupImportMode
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.data.DEFAULT_HOME_ID
import com.leavingcheck.app.data.HomeProfile
import com.leavingcheck.app.data.LeavingCheckBackup
import com.leavingcheck.app.data.LeavingCheckRepository
import com.leavingcheck.app.data.NfcScanResult
import com.leavingcheck.app.data.NfcTagDetails
import com.leavingcheck.app.data.PERMISSION_PROMPT_STAGE_COMPLETED
import com.leavingcheck.app.data.PERMISSION_PROMPT_STAGE_INITIAL_SHOWN
import com.leavingcheck.app.data.PERMISSION_PROMPT_STAGE_NOT_SHOWN
import com.leavingcheck.app.data.generateHomeShareKey
import com.leavingcheck.app.data.WifiEvaluationOutcome
import com.leavingcheck.app.i18n.AppStrings
import com.leavingcheck.app.i18n.LanguageOption
import com.leavingcheck.app.i18n.LocalizationManager
import com.leavingcheck.app.nfc.LeavingCheckNfcPayload
import com.leavingcheck.app.nfc.NfcTagInspector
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
        val byteCount: Int,
        val wifiSsidIncluded: String? = null,
        val wifiOmittedDueToSpace: Boolean = false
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

data class PendingTagRewrite(
    val item: CheckItem,
    val home: HomeProfile,
    val outdatedTagFormat: Boolean = false,
    val outdatedTagHomeName: String? = null,
    val outdatedTagItemTitle: String? = null,
    val outdatedTagWifiSsid: String? = null,
    val wifiUpdateNeeded: Boolean = false
)

data class NfcInspectState(
    val isActive: Boolean = false,
    val isReading: Boolean = false,
    val lastResult: NfcTagDetails? = null,
    val matchedItemTitle: String? = null,
    val matchedHomeName: String? = null,
    val errorMessage: String? = null
)

enum class PermissionPromptMode {
    INITIAL,
    FOLLOW_UP,
    MANUAL
}

data class PermissionStatusSnapshot(
    val fineLocationGranted: Boolean,
    val backgroundLocationGranted: Boolean,
    val installPackagesGranted: Boolean
) {
    val allGranted: Boolean
        get() = fineLocationGranted && backgroundLocationGranted && installPackagesGranted
}

enum class UnknownNfcTagStep {
    SELECT_HOME,
    CHOOSE_ACTION,
    NAME_DIRECT,
    OFFER_WRITE
}

data class PendingUnknownNfcTag(
    val tagUidHex: String,
    val tagDetails: NfcTagDetails? = null,
    val detectedWifiSsid: String? = null,
    val wifiMatchedHomeId: String? = null,
    val selectedHomeId: String? = null,
    val step: UnknownNfcTagStep = UnknownNfcTagStep.SELECT_HOME,
    val linkedItem: CheckItem? = null,
    val linkedHome: HomeProfile? = null
)

data class LeavingCheckUiState(
    val homes: List<HomeProfile> = listOf(
        HomeProfile(
            id = DEFAULT_HOME_ID,
            shareKey = generateHomeShareKey(),
            name = "Mein Zuhause"
        )
    ),
    val allItems: List<CheckItem> = emptyList(),
    val settings: AppSettingsState = AppSettingsState(),
    val pendingUnknownNfcTag: PendingUnknownNfcTag? = null,
    val pendingTagRewrite: PendingTagRewrite? = null,
    val nfcWriteStatus: NfcWriteStatus = NfcWriteStatus.Idle,
    val nfcInspectState: NfcInspectState = NfcInspectState(),
    val isLoaded: Boolean = false,
    val showTutorialReplay: Boolean = false,
    val activePermissionPromptMode: PermissionPromptMode? = null,
    val updateStatus: AppUpdateStatus = AppUpdateStatus.Idle,
    val pendingBackupImport: LeavingCheckBackup? = null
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
    val isNfcInspectModeActive: Boolean
        get() = nfcInspectState.isActive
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
    private val updateManager: AppUpdateManager,
    private val localizationManager: LocalizationManager,
    private val backupFileManager: BackupFileManager
) : ViewModel() {

    val availableLanguages: List<LanguageOption>
        get() = localizationManager.availableLanguages

    fun getSystemLanguageDisplayName(): String = localizationManager.getSystemLanguageDisplayName()

    private fun strings(): AppStrings =
        localizationManager.getStrings(uiState.value.settings.languageCode)

    private val pendingUnknownNfcTag = MutableStateFlow<PendingUnknownNfcTag?>(null)
    private val pendingTagRewrite = MutableStateFlow<PendingTagRewrite?>(null)
    private val nfcWriteStatus = MutableStateFlow<NfcWriteStatus>(NfcWriteStatus.Idle)
    private val nfcInspectState = MutableStateFlow(NfcInspectState())
    private val showTutorialReplay = MutableStateFlow(false)
    private val activePermissionPromptMode = MutableStateFlow<PermissionPromptMode?>(null)
    private val updateStatus = MutableStateFlow<AppUpdateStatus>(AppUpdateStatus.Idle)
    private val pendingBackupImport = MutableStateFlow<LeavingCheckBackup?>(null)

    private var hasAttemptedStartupUpdateCheck = false
    private var hasEvaluatedLaunchPermissions = false
    private var showedInitialPermissionPromptThisSession = false
    private var downloadJob: Job? = null

    private val _snackbarMessages = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val snackbarMessages: SharedFlow<String> = _snackbarMessages.asSharedFlow()

    private val _installActions = MutableSharedFlow<UpdateInstallAction>(extraBufferCapacity = 2)
    val installActions: SharedFlow<UpdateInstallAction> = _installActions.asSharedFlow()

    private val _shareBackupIntents = MutableSharedFlow<Intent>(extraBufferCapacity = 2)
    val shareBackupIntents: SharedFlow<Intent> = _shareBackupIntents.asSharedFlow()

    private val baseUiState = combine(
        repository.dataFlow,
        pendingUnknownNfcTag,
        pendingTagRewrite,
        nfcWriteStatus,
        showTutorialReplay
    ) { persisted, pendingUnknown, pendingRewrite, writeStatus, tutorialReplay ->
        LeavingCheckUiState(
            homes = persisted.homes,
            allItems = persisted.items,
            settings = persisted.settings,
            pendingUnknownNfcTag = pendingUnknown,
            pendingTagRewrite = pendingRewrite,
            nfcWriteStatus = writeStatus,
            isLoaded = true,
            showTutorialReplay = tutorialReplay
        )
    }

    val uiState: StateFlow<LeavingCheckUiState> = combine(
        baseUiState,
        updateStatus,
        pendingBackupImport,
        nfcInspectState,
        activePermissionPromptMode
    ) { state, currentUpdateStatus, pendingBackup, inspectState, permissionMode ->
        state.copy(
            updateStatus = currentUpdateStatus,
            pendingBackupImport = pendingBackup,
            nfcInspectState = inspectState,
            activePermissionPromptMode = permissionMode
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = LeavingCheckUiState()
    )

    fun onSelectHome(homeId: String) {
        pendingTagRewrite.value = null
        nfcWriteStatus.value = NfcWriteStatus.Idle
        viewModelScope.launch { repository.selectActiveHome(homeId) }
    }

    fun onAddHome(name: String, initialWifiSsid: String?, addStarterItems: Boolean = true) {
        viewModelScope.launch {
            val created = repository.addHome(name, initialWifiSsid, addStarterItems)
            if (created != null) {
                _snackbarMessages.tryEmit(strings().format("snackbar.home_added", "home" to created.name))
            }
        }
    }

    fun onRenameHome(homeId: String, newName: String) {
        viewModelScope.launch {
            val linkedTagCount = repository.renameHome(homeId, newName)
            val msgKey = if (linkedTagCount > 0) {
                "snackbar.home_renamed_tags_hint"
            } else {
                "snackbar.home_renamed"
            }
            _snackbarMessages.tryEmit(strings()[msgKey])
        }
    }

    fun onDeleteHome(homeId: String) {
        viewModelScope.launch {
            val deleted = repository.deleteHome(homeId)
            if (deleted) {
                pendingTagRewrite.value = null
                nfcWriteStatus.value = NfcWriteStatus.Idle
                _snackbarMessages.tryEmit(strings()["snackbar.home_deleted"])
            } else {
                _snackbarMessages.tryEmit(strings()["snackbar.home_min_one"])
            }
        }
    }

    fun onAddWifiSsidToHome(homeId: String, ssid: String) {
        viewModelScope.launch {
            val clean = ssid.trim()
            val outcome = repository.addWifiSsidToHome(homeId, clean)
            if (outcome.added) {
                val msgKey = if (outcome.markedTagCount > 0) {
                    "snackbar.wifi_saved_tags_hint"
                } else {
                    "snackbar.wifi_saved"
                }
                _snackbarMessages.tryEmit(strings().format(msgKey, "ssid" to clean))
            }
        }
    }

    fun onRemoveWifiSsidFromHome(homeId: String, ssid: String) {
        viewModelScope.launch {
            repository.removeWifiSsidFromHome(homeId, ssid)
            _snackbarMessages.tryEmit(strings().format("snackbar.wifi_removed", "ssid" to ssid))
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
        viewModelScope.launch {
            val markedForRewrite = repository.renameItem(id, newTitle)
            if (markedForRewrite) {
                _snackbarMessages.tryEmit(strings()["snackbar.item_renamed_tag_hint"])
            }
        }
    }

    fun onDeleteItem(id: String) {
        val currentWrite = nfcWriteStatus.value
        if (currentWrite is NfcWriteStatus.ReadyToWrite && currentWrite.targetItem.id == id) {
            nfcWriteStatus.value = NfcWriteStatus.Idle
        }
        if (pendingTagRewrite.value?.item?.id == id) {
            pendingTagRewrite.value = null
            nfcWriteStatus.value = NfcWriteStatus.Idle
        }
        viewModelScope.launch { repository.deleteItem(id) }
    }

    fun onUnlinkNfcTag(id: String) {
        viewModelScope.launch {
            repository.unlinkNfcTag(id)
            _snackbarMessages.tryEmit(strings()["snackbar.nfc_unlinked"])
        }
    }

    fun onManualReset() {
        val activeHome = uiState.value.activeHome
        viewModelScope.launch {
            repository.resetChecksForHome(activeHome.id)
            _snackbarMessages.tryEmit(
                strings().format("snackbar.checklist_reset", "home" to activeHome.name)
            )
        }
    }

    fun onStartNfcWrite(item: CheckItem) {
        val homeName = uiState.value.homes.firstOrNull { it.id == item.homeId }?.name
            ?: uiState.value.activeHome.name
        nfcInspectState.value = nfcInspectState.value.copy(isActive = false, isReading = false)
        nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(item, homeName)
    }

    fun onCreateItemAndStartNfcWrite(title: String) {
        val activeHome = uiState.value.activeHome
        nfcInspectState.value = nfcInspectState.value.copy(isActive = false, isReading = false)
        viewModelScope.launch {
            val created = repository.addItemAndReturn(title, activeHome.id) ?: return@launch
            nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(created, activeHome.name)
        }
    }

    fun onCancelNfcWrite() {
        nfcWriteStatus.value = NfcWriteStatus.Idle
    }

    fun onToggleNfcInspectMode() {
        val current = nfcInspectState.value
        if (current.isActive) {
            nfcInspectState.value = current.copy(isActive = false, isReading = false)
        } else {
            nfcWriteStatus.value = NfcWriteStatus.Idle
            nfcInspectState.value = current.copy(
                isActive = true,
                isReading = false,
                errorMessage = null
            )
        }
    }

    fun onStopNfcInspectMode() {
        val current = nfcInspectState.value
        if (current.isActive || current.isReading) {
            nfcInspectState.value = current.copy(isActive = false, isReading = false)
        }
    }

    fun onClearNfcInspectResult() {
        nfcInspectState.value = nfcInspectState.value.copy(
            lastResult = null,
            matchedItemTitle = null,
            matchedHomeName = null,
            errorMessage = null
        )
    }

    fun onNfcTagDetectedForInspect(
        tag: Tag,
        cachedMessageHint: NdefMessage? = null,
        onHapticTrigger: () -> Unit
    ) {
        nfcInspectState.value = nfcInspectState.value.copy(
            isReading = true,
            errorMessage = null
        )
        viewModelScope.launch {
            val s = strings()
            val details = runCatching {
                NfcTagInspector.inspectTag(tag, cachedMessageHint)
            }.getOrNull()

            if (details == null) {
                nfcInspectState.value = nfcInspectState.value.copy(
                    isReading = false,
                    errorMessage = s["nfc.inspect_err_read"]
                )
                return@launch
            }

            onHapticTrigger()
            val snapshot = uiState.value
            val matchedItem = details.uidHex?.let { uid ->
                snapshot.allItems.firstOrNull { it.nfcTagUid.equals(uid, ignoreCase = true) }
            } ?: details.leavingCheckItemIdPrefix?.takeIf { it.length >= 6 }?.let { prefix ->
                val cleanPrefix = prefix.replace("-", "").lowercase()
                snapshot.allItems.firstOrNull {
                    it.id.replace("-", "").lowercase().startsWith(cleanPrefix)
                }
            }
            val matchedHome = matchedItem?.let { item ->
                snapshot.homes.firstOrNull { it.id == item.homeId }
            }

            nfcInspectState.value = nfcInspectState.value.copy(
                isReading = false,
                lastResult = details,
                matchedItemTitle = matchedItem?.title,
                matchedHomeName = matchedHome?.name,
                errorMessage = null
            )

            _snackbarMessages.tryEmit(
                s.format(
                    "snackbar.nfc_inspected",
                    "chip" to (details.chipModel ?: s["nfc.inspect_unknown"]),
                    "uid" to (details.uidHex ?: "—")
                )
            )
        }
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
            val s = strings()
            when (
                val result = NfcTagWriter.writeCheckItemTag(
                    tag = tag,
                    itemId = targetItem.id,
                    itemTitle = targetItem.title,
                    homeShareKey = targetHome.shareKey,
                    homeName = targetHome.name,
                    homeWifiSsid = targetHome.primaryWifiSsid,
                    strings = s,
                    packageName = packageName
                )
            ) {
                is NfcWriteResult.Success -> {
                    repository.linkNfcTagToItem(
                        itemId = targetItem.id,
                        rawUid = result.tagUidHex,
                        wifiOmittedForSpace = result.wifiOmittedDueToSpace,
                        tagDetails = result.tagDetails
                    )
                    onHapticTrigger()
                    val wasRewritePrompt = pendingTagRewrite.value?.item?.id == targetItem.id
                    val wasUnknownTagWrite =
                        pendingUnknownNfcTag.value?.step == UnknownNfcTagStep.OFFER_WRITE &&
                            pendingUnknownNfcTag.value?.linkedItem?.id == targetItem.id
                    if (wasRewritePrompt) {
                        pendingTagRewrite.value = null
                        nfcWriteStatus.value = NfcWriteStatus.Idle
                        val msg = when {
                            result.wifiSsidIncluded != null -> s.format(
                                "snackbar.nfc_tag_updated_wifi",
                                "title" to targetItem.title,
                                "home" to targetHome.name,
                                "wifi" to result.wifiSsidIncluded
                            )
                            result.wifiOmittedDueToSpace -> s.format(
                                "snackbar.nfc_tag_updated_no_wifi_space",
                                "title" to targetItem.title,
                                "home" to targetHome.name
                            )
                            else -> s.format(
                                "snackbar.nfc_tag_updated",
                                "title" to targetItem.title,
                                "home" to targetHome.name
                            )
                        }
                        _snackbarMessages.tryEmit(msg)
                    } else if (wasUnknownTagWrite) {
                        pendingUnknownNfcTag.value = null
                        nfcWriteStatus.value = NfcWriteStatus.Idle
                        val msg = when {
                            result.wifiSsidIncluded != null -> s.format(
                                "snackbar.nfc_written_wifi",
                                "title" to targetItem.title,
                                "home" to targetHome.name,
                                "wifi" to result.wifiSsidIncluded
                            )
                            result.wifiOmittedDueToSpace -> s.format(
                                "snackbar.nfc_written_no_wifi_space",
                                "title" to targetItem.title,
                                "home" to targetHome.name
                            )
                            else -> s.format(
                                "snackbar.nfc_written",
                                "title" to targetItem.title,
                                "home" to targetHome.name
                            )
                        }
                        _snackbarMessages.tryEmit(msg)
                    } else {
                        nfcWriteStatus.value = NfcWriteStatus.Success(
                            itemTitle = targetItem.title,
                            homeName = targetHome.name,
                            tagUidHex = result.tagUidHex,
                            byteCount = result.byteCount,
                            wifiSsidIncluded = result.wifiSsidIncluded,
                            wifiOmittedDueToSpace = result.wifiOmittedDueToSpace
                        )
                        val msg = when {
                            result.wifiSsidIncluded != null -> s.format(
                                "snackbar.nfc_written_wifi",
                                "title" to targetItem.title,
                                "home" to targetHome.name,
                                "wifi" to result.wifiSsidIncluded
                            )
                            result.wifiOmittedDueToSpace -> s.format(
                                "snackbar.nfc_written_no_wifi_space",
                                "title" to targetItem.title,
                                "home" to targetHome.name
                            )
                            else -> s.format(
                                "snackbar.nfc_written",
                                "title" to targetItem.title,
                                "home" to targetHome.name
                            )
                        }
                        _snackbarMessages.tryEmit(msg)
                    }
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

    fun onDismissPendingTagRewrite() {
        pendingTagRewrite.value = null
        nfcWriteStatus.value = NfcWriteStatus.Idle
    }

    fun onNfcTagScanned(
        tagUidHex: String?,
        payload: LeavingCheckNfcPayload? = null,
        tagDetails: NfcTagDetails? = null,
        onHapticTrigger: () -> Unit
    ) {
        viewModelScope.launch {
            val s = strings()
            when (val result = repository.handleNfcTagScanned(tagUidHex, payload, tagDetails)) {
                is NfcScanResult.CheckedExisting -> {
                    onHapticTrigger()
                    if (result.needsTagRewrite) {
                        pendingTagRewrite.value = PendingTagRewrite(
                            item = result.item,
                            home = result.home,
                            outdatedTagFormat = result.outdatedTagFormat,
                            outdatedTagHomeName = result.outdatedTagHomeName,
                            outdatedTagItemTitle = result.outdatedTagItemTitle,
                            outdatedTagWifiSsid = result.outdatedTagWifiSsid,
                            wifiUpdateNeeded = result.wifiUpdateNeeded
                        )
                        nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(
                            targetItem = result.item,
                            homeName = result.home.name
                        )
                    } else if (result.syncedNamesFromTag) {
                        _snackbarMessages.tryEmit(
                            s.format(
                                "snackbar.nfc_synced_from_tag",
                                "title" to result.item.title,
                                "home" to result.home.name
                            )
                        )
                    } else {
                        val homeSuffix = if (result.switchedHome || uiState.value.homes.size > 1) {
                            " (${result.home.name})"
                        } else {
                            ""
                        }
                        _snackbarMessages.tryEmit(
                            s.format(
                                "snackbar.nfc_checked",
                                "title" to result.item.title,
                                "homeSuffix" to homeSuffix
                            )
                        )
                    }
                }

                is NfcScanResult.CreatedFromSharedTag -> {
                    onHapticTrigger()
                    val msg = when {
                        result.createdHome && result.importedWifiSsid != null -> s.format(
                            "snackbar.nfc_shared_created_home_wifi",
                            "home" to result.home.name,
                            "wifi" to result.importedWifiSsid,
                            "title" to result.item.title
                        )
                        result.createdHome -> s.format(
                            "snackbar.nfc_shared_created_home",
                            "home" to result.home.name,
                            "title" to result.item.title
                        )
                        else -> s.format(
                            "snackbar.nfc_shared_created_item",
                            "title" to result.item.title,
                            "home" to result.home.name
                        )
                    }
                    _snackbarMessages.tryEmit(msg)
                }

                is NfcScanResult.NeedsUnknownTagSetup -> {
                    onHapticTrigger()
                    val autoHome = result.autoSelectedHome
                    pendingUnknownNfcTag.value = PendingUnknownNfcTag(
                        tagUidHex = result.tagUidHex,
                        tagDetails = result.tagDetails,
                        detectedWifiSsid = result.detectedWifiSsid,
                        wifiMatchedHomeId = result.wifiMatchedHome?.id,
                        selectedHomeId = autoHome?.id,
                        step = if (autoHome != null) {
                            UnknownNfcTagStep.CHOOSE_ACTION
                        } else {
                            UnknownNfcTagStep.SELECT_HOME
                        }
                    )
                }

                is NfcScanResult.CreatedNew -> {
                    onHapticTrigger()
                    val wifiMatched = result.detectedWifiSsid != null &&
                        result.home.matchesWifiSsid(result.detectedWifiSsid)
                    pendingUnknownNfcTag.value = PendingUnknownNfcTag(
                        tagUidHex = result.item.nfcTagUid ?: "",
                        tagDetails = result.item.tagDetails,
                        detectedWifiSsid = result.detectedWifiSsid,
                        wifiMatchedHomeId = if (wifiMatched) result.home.id else null,
                        selectedHomeId = result.home.id,
                        step = UnknownNfcTagStep.NAME_DIRECT,
                        linkedItem = result.item,
                        linkedHome = result.home
                    )
                }

                null -> {
                    _snackbarMessages.tryEmit(s["snackbar.nfc_unmatched"])
                }
            }
        }
    }

    fun onSelectHomeForUnknownTag(homeId: String) {
        val current = pendingUnknownNfcTag.value ?: return
        val hasUntaggedInHome = uiState.value.allItems.any {
            it.homeId == homeId && it.nfcTagUid.isNullOrBlank()
        }
        if (hasUntaggedInHome) {
            pendingUnknownNfcTag.value = current.copy(
                selectedHomeId = homeId,
                step = UnknownNfcTagStep.CHOOSE_ACTION
            )
        } else {
            // No untagged checkpoints left in selected home -> directly create a new unchecked item
            viewModelScope.launch {
                val createdPair = repository.createItemForUnknownTag(
                    homeId = homeId,
                    title = null,
                    rawUid = current.tagUidHex,
                    tagDetails = current.tagDetails
                ) ?: return@launch
                val (created, home) = createdPair
                pendingUnknownNfcTag.value = current.copy(
                    selectedHomeId = home.id,
                    step = UnknownNfcTagStep.NAME_DIRECT,
                    linkedItem = created,
                    linkedHome = home
                )
            }
        }
    }

    fun onBackToHomeSelectForUnknownTag() {
        val current = pendingUnknownNfcTag.value ?: return
        pendingUnknownNfcTag.value = current.copy(
            selectedHomeId = null,
            step = UnknownNfcTagStep.SELECT_HOME
        )
    }

    fun onEquipExistingItemWithUnknownTag(itemId: String) {
        val current = pendingUnknownNfcTag.value ?: return
        viewModelScope.launch {
            val linked = repository.linkUnknownTagToExistingItem(
                itemId = itemId,
                rawUid = current.tagUidHex,
                tagDetails = current.tagDetails
            ) ?: return@launch
            val (updatedItem, targetHome) = linked
            nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(
                targetItem = updatedItem,
                homeName = targetHome.name
            )
            pendingUnknownNfcTag.value = current.copy(
                selectedHomeId = targetHome.id,
                step = UnknownNfcTagStep.OFFER_WRITE,
                linkedItem = updatedItem,
                linkedHome = targetHome
            )
            _snackbarMessages.tryEmit(
                strings().format(
                    "snackbar.nfc_linked_existing",
                    "title" to updatedItem.title,
                    "home" to targetHome.name
                )
            )
        }
    }

    fun onCreateNewItemWithUnknownTag(title: String) {
        val current = pendingUnknownNfcTag.value ?: return
        val targetHomeId = current.selectedHomeId ?: uiState.value.activeHome.id
        viewModelScope.launch {
            val createdPair = repository.createItemForUnknownTag(
                homeId = targetHomeId,
                title = title,
                rawUid = current.tagUidHex,
                tagDetails = current.tagDetails
            ) ?: return@launch
            val (created, targetHome) = createdPair
            nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(
                targetItem = created,
                homeName = targetHome.name
            )
            pendingUnknownNfcTag.value = current.copy(
                selectedHomeId = targetHome.id,
                step = UnknownNfcTagStep.OFFER_WRITE,
                linkedItem = created,
                linkedHome = targetHome
            )
            _snackbarMessages.tryEmit(
                strings().format(
                    "snackbar.nfc_created_unlinked_check",
                    "title" to created.title,
                    "home" to targetHome.name
                )
            )
        }
    }

    fun onConfirmDirectNewNfcItemName(title: String) {
        val current = pendingUnknownNfcTag.value ?: return
        val created = current.linkedItem ?: return
        val targetHome = current.linkedHome
            ?: uiState.value.homes.firstOrNull { it.id == created.homeId }
            ?: uiState.value.activeHome
        val trimmed = title.trim()

        viewModelScope.launch {
            val finalItem = if (trimmed.isNotEmpty() && trimmed != created.title) {
                repository.renameItem(created.id, trimmed)
                created.copy(title = trimmed)
            } else {
                created
            }
            nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(
                targetItem = finalItem,
                homeName = targetHome.name
            )
            pendingUnknownNfcTag.value = current.copy(
                step = UnknownNfcTagStep.OFFER_WRITE,
                linkedItem = finalItem,
                linkedHome = targetHome
            )
            _snackbarMessages.tryEmit(
                strings().format(
                    "snackbar.nfc_created_unlinked_check",
                    "title" to finalItem.title,
                    "home" to targetHome.name
                )
            )
        }
    }

    fun onDismissUnknownNfcTagDialog() {
        val current = pendingUnknownNfcTag.value ?: return
        pendingUnknownNfcTag.value = null
        if (current.step == UnknownNfcTagStep.OFFER_WRITE) {
            nfcWriteStatus.value = NfcWriteStatus.Idle
        } else if (current.step == UnknownNfcTagStep.NAME_DIRECT && current.linkedItem != null) {
            _snackbarMessages.tryEmit(
                strings().format("snackbar.nfc_kept_default", "title" to current.linkedItem.title)
            )
        }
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

    fun onSelectLanguage(languageCode: String) {
        viewModelScope.launch { repository.setLanguageCode(languageCode) }
    }

    fun onOpenTutorial() {
        showTutorialReplay.value = true
    }

    fun onCompleteOnboarding(permissionStatus: PermissionStatusSnapshot) {
        val state = uiState.value
        val shouldTriggerInitialPermissions = !showTutorialReplay.value &&
            state.settings.permissionPromptStage == PERMISSION_PROMPT_STAGE_NOT_SHOWN
        showTutorialReplay.value = false
        hasEvaluatedLaunchPermissions = true

        viewModelScope.launch {
            repository.markOnboardingCompleted()
            if (shouldTriggerInitialPermissions) {
                if (permissionStatus.allGranted) {
                    repository.setPermissionPromptStage(PERMISSION_PROMPT_STAGE_COMPLETED)
                } else {
                    showedInitialPermissionPromptThisSession = true
                    activePermissionPromptMode.value = PermissionPromptMode.INITIAL
                }
            }
        }
    }

    fun onEvaluateStartupPermissionPrompt(permissionStatus: PermissionStatusSnapshot) {
        val state = uiState.value
        if (!state.isLoaded || hasEvaluatedLaunchPermissions) return
        // Auf den Abschluss des Erststart-Tutorials warten
        if (!state.settings.hasCompletedOnboarding) return

        hasEvaluatedLaunchPermissions = true
        when (state.settings.permissionPromptStage) {
            PERMISSION_PROMPT_STAGE_NOT_SHOWN -> {
                if (permissionStatus.allGranted) {
                    viewModelScope.launch {
                        repository.setPermissionPromptStage(PERMISSION_PROMPT_STAGE_COMPLETED)
                    }
                } else {
                    showedInitialPermissionPromptThisSession = true
                    activePermissionPromptMode.value = PermissionPromptMode.INITIAL
                }
            }

            PERMISSION_PROMPT_STAGE_INITIAL_SHOWN -> {
                if (showedInitialPermissionPromptThisSession) return
                if (permissionStatus.allGranted) {
                    viewModelScope.launch {
                        repository.setPermissionPromptStage(PERMISSION_PROMPT_STAGE_COMPLETED)
                    }
                } else {
                    activePermissionPromptMode.value = PermissionPromptMode.FOLLOW_UP
                }
            }

            else -> Unit
        }
    }

    fun onOpenPermissionsDialog() {
        activePermissionPromptMode.value = PermissionPromptMode.MANUAL
    }

    fun onDismissPermissionPrompt(permissionStatus: PermissionStatusSnapshot) {
        val mode = activePermissionPromptMode.value ?: return
        activePermissionPromptMode.value = null
        when (mode) {
            PermissionPromptMode.INITIAL -> {
                val nextStage = if (permissionStatus.allGranted) {
                    PERMISSION_PROMPT_STAGE_COMPLETED
                } else {
                    PERMISSION_PROMPT_STAGE_INITIAL_SHOWN
                }
                viewModelScope.launch { repository.setPermissionPromptStage(nextStage) }
            }

            PermissionPromptMode.FOLLOW_UP -> {
                viewModelScope.launch {
                    repository.setPermissionPromptStage(PERMISSION_PROMPT_STAGE_COMPLETED)
                }
            }

            PermissionPromptMode.MANUAL -> {
                if (permissionStatus.allGranted &&
                    uiState.value.settings.permissionPromptStage != PERMISSION_PROMPT_STAGE_COMPLETED
                ) {
                    viewModelScope.launch {
                        repository.setPermissionPromptStage(PERMISSION_PROMPT_STAGE_COMPLETED)
                    }
                }
            }
        }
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

        when (val result = updateManager.checkLatestRelease(BuildConfig.VERSION_NAME, strings())) {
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
            val s = strings()
            updateStatus.value = AppUpdateStatus.Downloading(
                release = release,
                downloadedBytes = 0L,
                totalBytes = release.apkSizeBytes,
                progressPercent = 0
            )
            try {
                val downloadResult = updateManager.downloadApk(
                    release = release,
                    installedVersionName = BuildConfig.VERSION_NAME,
                    strings = s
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
                        message = error.message ?: s["update.err_download_failed"],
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
            _snackbarMessages.tryEmit(strings()["snackbar.download_cancelled"])
        }
    }

    fun onLaunchApkInstall() {
        val ready = updateStatus.value as? AppUpdateStatus.ReadyToInstall ?: return
        val s = strings()
        if (!updateManager.canRequestPackageInstalls()) {
            updateStatus.value = ready.copy(needsInstallPermission = true)
            _installActions.tryEmit(
                UpdateInstallAction.OpenUnknownSourcesSettings(
                    updateManager.createUnknownSourcesSettingsIntent()
                )
            )
            _snackbarMessages.tryEmit(s["snackbar.install_permission_hint"])
            return
        }

        val installIntent = updateManager.createInstallApkIntent(ready.apkFilePath)
        if (installIntent == null) {
            updateStatus.value = AppUpdateStatus.UpdateAvailable(ready.release)
            _snackbarMessages.tryEmit(s["snackbar.apk_missing_cache"])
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
                _snackbarMessages.tryEmit(strings()["snackbar.update_dismissed_cleaned"])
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
        val s = strings()
        when (val event = outcome.resetEvent) {
            is AutoResetEvent.HomeWifiReturn -> {
                _snackbarMessages.tryEmit(
                    s.format("snackbar.wifi_return_reset", "home" to event.homeName)
                )
            }

            is AutoResetEvent.DailyScheduledTime -> {
                _snackbarMessages.tryEmit(s["snackbar.daily_reset_done"])
            }

            null -> {
                outcome.switchedHomeName?.let { homeName ->
                    _snackbarMessages.tryEmit(
                        s.format("snackbar.wifi_switched_home", "home" to homeName)
                    )
                }
            }
        }
    }

    fun onShareBackup() {
        viewModelScope.launch {
            val s = strings()
            val snapshot = repository.createBackupSnapshot(BuildConfig.VERSION_NAME)
            val jsonText = BackupCodec.encode(snapshot)
            backupFileManager.createShareBackupIntent(jsonText, s)
                .onSuccess { chooserIntent ->
                    _shareBackupIntents.tryEmit(chooserIntent)
                }
                .onFailure { error ->
                    _snackbarMessages.tryEmit(error.message ?: s["backup.err_share_failed"])
                }
        }
    }

    fun onSaveBackupToUri(uri: Uri) {
        viewModelScope.launch {
            val s = strings()
            val snapshot = repository.createBackupSnapshot(BuildConfig.VERSION_NAME)
            val jsonText = BackupCodec.encode(snapshot)
            backupFileManager.writeBackupToUri(uri, jsonText, s)
                .onSuccess {
                    _snackbarMessages.tryEmit(s["snackbar.backup_saved"])
                }
                .onFailure { error ->
                    _snackbarMessages.tryEmit(error.message ?: s["backup.err_write_failed"])
                }
        }
    }

    fun onImportBackupUriSelected(uri: Uri) {
        viewModelScope.launch {
            val s = strings()
            backupFileManager.readBackupFromUri(uri, s)
                .onSuccess { backup ->
                    pendingBackupImport.value = backup
                }
                .onFailure { error ->
                    _snackbarMessages.tryEmit(error.message ?: s["backup.err_read_failed"])
                }
        }
    }

    fun onDismissPendingBackupImport() {
        pendingBackupImport.value = null
    }

    fun onConfirmBackupImport(mode: BackupImportMode, applySettingsOnMerge: Boolean) {
        val backup = pendingBackupImport.value ?: return
        pendingBackupImport.value = null
        pendingTagRewrite.value = null
        nfcWriteStatus.value = NfcWriteStatus.Idle
        viewModelScope.launch {
            val outcome = repository.importBackup(
                backup = backup,
                mode = mode,
                applySettingsOnMerge = applySettingsOnMerge
            )
            val s = strings()
            val msg = when (outcome.mode) {
                BackupImportMode.REPLACE -> s.format(
                    "snackbar.backup_imported_replace",
                    "homes" to outcome.totalHomes,
                    "items" to outcome.totalItems
                )
                BackupImportMode.MERGE -> if (outcome.addedHomes > 0 || outcome.addedItems > 0) {
                    s.format(
                        "snackbar.backup_imported_merge",
                        "homes" to outcome.addedHomes,
                        "items" to outcome.addedItems
                    )
                } else {
                    s.format(
                        "snackbar.backup_imported_merge_updated",
                        "homes" to outcome.totalHomes,
                        "items" to outcome.totalItems
                    )
                }
            }
            _snackbarMessages.tryEmit(msg)
        }
    }

    class Factory(
        private val repository: LeavingCheckRepository,
        private val updateManager: AppUpdateManager,
        private val localizationManager: LocalizationManager,
        private val backupFileManager: BackupFileManager
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return LeavingCheckViewModel(
                repository,
                updateManager,
                localizationManager,
                backupFileManager
            ) as T
        }
    }
}
