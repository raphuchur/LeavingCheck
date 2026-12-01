package com.leavingcheck.app.viewmodel

import android.nfc.Tag
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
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
    val showTutorialReplay: Boolean = false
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
}

class LeavingCheckViewModel(
    private val repository: LeavingCheckRepository
) : ViewModel() {

    private val pendingNewNfcItem = MutableStateFlow<CheckItem?>(null)
    private val nfcWriteStatus = MutableStateFlow<NfcWriteStatus>(NfcWriteStatus.Idle)
    private val showTutorialReplay = MutableStateFlow(false)

    private val _snackbarMessages = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val snackbarMessages: SharedFlow<String> = _snackbarMessages.asSharedFlow()

    val uiState: StateFlow<LeavingCheckUiState> = combine(
        repository.dataFlow,
        pendingNewNfcItem,
        nfcWriteStatus,
        showTutorialReplay
    ) { persisted, pendingNfc, writeStatus, tutorialReplay ->
        LeavingCheckUiState(
            homes = persisted.homes,
            allItems = persisted.items,
            settings = persisted.settings,
            pendingNewNfcItem = pendingNfc,
            nfcWriteStatus = writeStatus,
            isLoaded = true,
            showTutorialReplay = tutorialReplay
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
        private val repository: LeavingCheckRepository
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return LeavingCheckViewModel(repository) as T
        }
    }
}
