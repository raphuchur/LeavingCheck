package com.leavingcheck.app.viewmodel

import android.nfc.Tag
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.leavingcheck.app.data.AppSettingsState
import com.leavingcheck.app.data.AppThemeMode
import com.leavingcheck.app.data.AutoResetReason
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.data.LeavingCheckRepository
import com.leavingcheck.app.data.NfcScanResult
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
    data class ReadyToWrite(val targetItem: CheckItem) : NfcWriteStatus
    data class Writing(val targetItem: CheckItem) : NfcWriteStatus
    data class Success(val itemTitle: String, val tagUidHex: String?) : NfcWriteStatus
    data class Error(val targetItem: CheckItem, val message: String) : NfcWriteStatus
}

data class LeavingCheckUiState(
    val items: List<CheckItem> = emptyList(),
    val settings: AppSettingsState = AppSettingsState(),
    val pendingNewNfcItem: CheckItem? = null,
    val nfcWriteStatus: NfcWriteStatus = NfcWriteStatus.Idle
) {
    val totalCount: Int get() = items.size
    val checkedCount: Int get() = items.count { it.isChecked }
    val remainingCount: Int get() = totalCount - checkedCount
    val allChecked: Boolean get() = totalCount > 0 && remainingCount == 0
    val isNfcWriteModeActive: Boolean
        get() = nfcWriteStatus is NfcWriteStatus.ReadyToWrite || nfcWriteStatus is NfcWriteStatus.Writing
}

class LeavingCheckViewModel(
    private val repository: LeavingCheckRepository
) : ViewModel() {

    private val pendingNewNfcItem = MutableStateFlow<CheckItem?>(null)
    private val nfcWriteStatus = MutableStateFlow<NfcWriteStatus>(NfcWriteStatus.Idle)

    private val _snackbarMessages = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val snackbarMessages: SharedFlow<String> = _snackbarMessages.asSharedFlow()

    val uiState: StateFlow<LeavingCheckUiState> = combine(
        repository.dataFlow,
        pendingNewNfcItem,
        nfcWriteStatus
    ) { persisted, pendingNfc, writeStatus ->
        LeavingCheckUiState(
            items = persisted.items,
            settings = persisted.settings,
            pendingNewNfcItem = pendingNfc,
            nfcWriteStatus = writeStatus
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = LeavingCheckUiState()
    )

    fun onToggleItem(id: String) {
        viewModelScope.launch { repository.toggleItem(id) }
    }

    fun onAddItem(title: String) {
        viewModelScope.launch { repository.addItem(title) }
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
        viewModelScope.launch {
            repository.resetAllChecks()
            _snackbarMessages.tryEmit("Checkliste zurückgesetzt")
        }
    }

    fun onStartNfcWrite(item: CheckItem) {
        nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(item)
    }

    fun onCreateItemAndStartNfcWrite(title: String) {
        viewModelScope.launch {
            val created = repository.addItemAndReturn(title) ?: return@launch
            nfcWriteStatus.value = NfcWriteStatus.ReadyToWrite(created)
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
        val targetItem = when (current) {
            is NfcWriteStatus.ReadyToWrite -> current.targetItem
            is NfcWriteStatus.Error -> current.targetItem
            else -> return
        }

        nfcWriteStatus.value = NfcWriteStatus.Writing(targetItem)
        viewModelScope.launch {
            when (val result = NfcTagWriter.writeCheckItemTag(tag, targetItem.id, packageName)) {
                is NfcWriteResult.Success -> {
                    repository.linkNfcTagToItem(targetItem.id, result.tagUidHex)
                    onHapticTrigger()
                    nfcWriteStatus.value = NfcWriteStatus.Success(
                        itemTitle = targetItem.title,
                        tagUidHex = result.tagUidHex
                    )
                    _snackbarMessages.tryEmit("✓ NFC-Sticker für „${targetItem.title}“ beschrieben")
                }

                is NfcWriteResult.Error -> {
                    nfcWriteStatus.value = NfcWriteStatus.Error(
                        targetItem = targetItem,
                        message = result.message
                    )
                }
            }
        }
    }

    fun onNfcTagScanned(
        tagUidHex: String?,
        payloadItemId: String? = null,
        onHapticTrigger: () -> Unit
    ) {
        viewModelScope.launch {
            when (val result = repository.handleNfcTagScanned(tagUidHex, payloadItemId)) {
                is NfcScanResult.CheckedExisting -> {
                    onHapticTrigger()
                    _snackbarMessages.tryEmit("✓ ${result.item.title} per NFC bestätigt")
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

    fun onSaveHomeWifiSsid(ssid: String?) {
        viewModelScope.launch {
            repository.setHomeWifiSsid(ssid)
            if (ssid.isNullOrBlank()) {
                _snackbarMessages.tryEmit("Heim-WLAN entfernt")
            } else {
                _snackbarMessages.tryEmit("Heim-WLAN „${ssid.trim()}“ gespeichert")
            }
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

    fun onAutoResetOccurred(reason: AutoResetReason) {
        val msg = when (reason) {
            AutoResetReason.HOME_WIFI_RETURN ->
                "Willkommen zurück – Checkliste per Heim-WLAN zurückgesetzt"
            AutoResetReason.DAILY_SCHEDULED_TIME ->
                "Täglicher Uhrzeit-Reset ausgeführt"
        }
        _snackbarMessages.tryEmit(msg)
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
