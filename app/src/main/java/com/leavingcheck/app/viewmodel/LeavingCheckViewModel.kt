package com.leavingcheck.app.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.leavingcheck.app.data.AppSettingsState
import com.leavingcheck.app.data.AppThemeMode
import com.leavingcheck.app.data.AutoResetReason
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.data.LeavingCheckRepository
import com.leavingcheck.app.data.NfcScanResult
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class LeavingCheckUiState(
    val items: List<CheckItem> = emptyList(),
    val settings: AppSettingsState = AppSettingsState(),
    val pendingNewNfcItem: CheckItem? = null
) {
    val totalCount: Int get() = items.size
    val checkedCount: Int get() = items.count { it.isChecked }
    val remainingCount: Int get() = totalCount - checkedCount
    val allChecked: Boolean get() = totalCount > 0 && remainingCount == 0
}

class LeavingCheckViewModel(
    private val repository: LeavingCheckRepository
) : ViewModel() {

    private val pendingNewNfcItem = MutableStateFlow<CheckItem?>(null)

    private val _snackbarMessages = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val snackbarMessages: SharedFlow<String> = _snackbarMessages.asSharedFlow()

    val uiState: StateFlow<LeavingCheckUiState> = combine(
        repository.dataFlow,
        pendingNewNfcItem
    ) { persisted, pendingNfc ->
        LeavingCheckUiState(
            items = persisted.items,
            settings = persisted.settings,
            pendingNewNfcItem = pendingNfc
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

    fun onNfcTagScanned(tagUidHex: String, onHapticTrigger: () -> Unit) {
        viewModelScope.launch {
            when (val result = repository.handleNfcTagScanned(tagUidHex)) {
                is NfcScanResult.CheckedExisting -> {
                    onHapticTrigger()
                    _snackbarMessages.tryEmit("✓ ${result.item.title} per NFC bestätigt")
                }

                is NfcScanResult.CreatedNew -> {
                    onHapticTrigger()
                    pendingNewNfcItem.value = result.item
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
