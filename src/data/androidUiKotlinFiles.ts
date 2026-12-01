import { AndroidProjectFile } from '../types/leavingCheck';

export const ANDROID_UI_KOTLIN_FILES: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/leavingcheck/app/viewmodel/LeavingCheckViewModel.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Reaktives StateFlow-ViewModel für Checkliste, NFC, Heim-WLAN-Karenzzeit, Uhrzeit-Reset und Dark Mode',
    content: `package com.leavingcheck.app.viewmodel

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
                    _snackbarMessages.tryEmit("✓ \${result.item.title} per NFC bestätigt")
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
            _snackbarMessages.tryEmit("✓ \${pending.title} per NFC angelegt")
        }
    }

    fun onDismissNewNfcItemDialog() {
        val pending = pendingNewNfcItem.value ?: return
        pendingNewNfcItem.value = null
        _snackbarMessages.tryEmit("✓ \${pending.title} automatisch gespeichert")
    }

    fun onSaveHomeWifiSsid(ssid: String?) {
        viewModelScope.launch {
            repository.setHomeWifiSsid(ssid)
            if (ssid.isNullOrBlank()) {
                _snackbarMessages.tryEmit("Heim-WLAN entfernt")
            } else {
                _snackbarMessages.tryEmit("Heim-WLAN „\${ssid.trim()}“ gespeichert")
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
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/theme/Theme.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Material 3 Light- und Dark-ColorSchemes mit System-/Hell-/Dunkel-Umschaltung',
    content: `package com.leavingcheck.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.leavingcheck.app.data.AppThemeMode

private val LightColors = lightColorScheme(
    primary = Color(0xFF1D4ED8),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFDBEAFE),
    onPrimaryContainer = Color(0xFF1E3A8A),
    secondary = Color(0xFF15803D),
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFDCFCE7),
    onSecondaryContainer = Color(0xFF14532D),
    tertiary = Color(0xFFB45309),
    onTertiary = Color.White,
    tertiaryContainer = Color(0xFFFEF3C7),
    onTertiaryContainer = Color(0xFF78350F),
    background = Color(0xFFF8FAFC),
    onBackground = Color(0xFF0F172A),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFF1F5F9),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFCBD5E1)
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF60A5FA),
    onPrimary = Color(0xFF0F172A),
    primaryContainer = Color(0xFF1E3A8A),
    onPrimaryContainer = Color(0xFFDBEAFE),
    secondary = Color(0xFF4ADE80),
    onSecondary = Color(0xFF052E16),
    secondaryContainer = Color(0xFF14532D),
    onSecondaryContainer = Color(0xFFDCFCE7),
    tertiary = Color(0xFFFBBF24),
    onTertiary = Color(0xFF451A03),
    tertiaryContainer = Color(0xFF78350F),
    onTertiaryContainer = Color(0xFFFEF3C7),
    background = Color(0xFF0F172A),
    onBackground = Color(0xFFF8FAFC),
    surface = Color(0xFF1E293B),
    onSurface = Color(0xFFF8FAFC),
    surfaceVariant = Color(0xFF334155),
    onSurfaceVariant = Color(0xFFCBD5E1),
    outline = Color(0xFF475569)
)

@Composable
fun LeavingCheckTheme(
    themeMode: AppThemeMode = AppThemeMode.SYSTEM,
    content: @Composable () -> Unit
) {
    val useDarkTheme = when (themeMode) {
        AppThemeMode.SYSTEM -> isSystemInDarkTheme()
        AppThemeMode.LIGHT -> false
        AppThemeMode.DARK -> true
    }

    MaterialTheme(
        colorScheme = if (useDarkTheme) DarkColors else LightColors,
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/StatusSummaryCard.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Prominente Status-Karte (Grün: Alles geprüft / Amber: Noch X von Y offen)',
    content: `package com.leavingcheck.app.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
fun StatusSummaryCard(
    checkedCount: Int,
    totalCount: Int,
    modifier: Modifier = Modifier
) {
    val allChecked = totalCount > 0 && checkedCount == totalCount
    val remaining = (totalCount - checkedCount).coerceAtLeast(0)

    val containerColor = when {
        totalCount == 0 -> MaterialTheme.colorScheme.surfaceVariant
        allChecked -> MaterialTheme.colorScheme.secondaryContainer
        else -> MaterialTheme.colorScheme.tertiaryContainer
    }

    val contentColor = when {
        totalCount == 0 -> MaterialTheme.colorScheme.onSurfaceVariant
        allChecked -> MaterialTheme.colorScheme.onSecondaryContainer
        else -> MaterialTheme.colorScheme.onTertiaryContainer
    }

    val title = when {
        totalCount == 0 -> "Noch keine Prüfpunkte"
        allChecked -> "Alles geprüft – bereit zum Gehen"
        else -> "Noch $remaining von $totalCount Punkten offen"
    }

    val subtitle = when {
        totalCount == 0 -> "Tippe auf + oder halte einen NFC-Sticker ans Gerät."
        allChecked -> "Alle $totalCount Punkte wurden bestätigt."
        else -> "$checkedCount von $totalCount erledigt · Tippe oder scanne NFC-Sticker"
    }

    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(
            containerColor = containerColor,
            contentColor = contentColor
        )
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 18.dp),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = if (allChecked) Icons.Rounded.Verified else Icons.Rounded.WarningAmber,
                contentDescription = null,
                modifier = Modifier.size(32.dp)
            )
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = contentColor.copy(alpha = 0.85f)
                )
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/CheckItemRow.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Checklisten-Zeile mit Tap-Toggle, formatiertem Zeitstempel, NFC-Icon und Kontextmenü',
    content: `package com.leavingcheck.app.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.LinkOff
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Nfc
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.data.CheckItem
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

@Composable
fun CheckItemRow(
    item: CheckItem,
    onToggle: () -> Unit,
    onRenameClick: () -> Unit,
    onUnlinkNfcClick: () -> Unit,
    onDeleteClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    var menuExpanded by remember { mutableStateOf(false) }
    val formattedTime = remember(item.lastCheckedTimestamp) {
        formatGermanTimestamp(item.lastCheckedTimestamp)
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onToggle),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = if (item.isChecked) {
                MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.35f)
            } else {
                MaterialTheme.colorScheme.surface
            }
        )
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 16.dp, top = 12.dp, bottom = 12.dp, end = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Icon(
                imageVector = if (item.isChecked) {
                    Icons.Rounded.CheckCircle
                } else {
                    Icons.Rounded.RadioButtonUnchecked
                },
                contentDescription = if (item.isChecked) "Erledigt" else "Offen",
                tint = if (item.isChecked) {
                    MaterialTheme.colorScheme.secondary
                } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                },
                modifier = Modifier.size(28.dp)
            )

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = item.title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    textDecoration = if (item.isChecked) TextDecoration.LineThrough else TextDecoration.None
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = formattedTime,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (!item.nfcTagUid.isNullOrBlank()) {
                        Text(
                            text = "·",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Icon(
                            imageVector = Icons.Rounded.Nfc,
                            contentDescription = "Mit NFC-Sticker verknüpft",
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(15.dp)
                        )
                        Text(
                            text = "NFC",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            }

            Box {
                IconButton(onClick = { menuExpanded = true }) {
                    Icon(
                        imageVector = Icons.Rounded.MoreVert,
                        contentDescription = "Optionen"
                    )
                }
                DropdownMenu(
                    expanded = menuExpanded,
                    onDismissRequest = { menuExpanded = false }
                ) {
                    DropdownMenuItem(
                        text = { Text("Umbenennen") },
                        leadingIcon = { Icon(Icons.Rounded.Edit, contentDescription = null) },
                        onClick = {
                            menuExpanded = false
                            onRenameClick()
                        }
                    )
                    if (!item.nfcTagUid.isNullOrBlank()) {
                        DropdownMenuItem(
                            text = { Text("NFC-Verknüpfung entfernen") },
                            leadingIcon = { Icon(Icons.Rounded.LinkOff, contentDescription = null) },
                            onClick = {
                                menuExpanded = false
                                onUnlinkNfcClick()
                            }
                        )
                    }
                    DropdownMenuItem(
                        text = { Text("Löschen") },
                        leadingIcon = { Icon(Icons.Rounded.Delete, contentDescription = null) },
                        onClick = {
                            menuExpanded = false
                            onDeleteClick()
                        }
                    )
                }
            }
        }
    }
}

private fun formatGermanTimestamp(timestamp: Long?): String {
    if (timestamp == null) return "Noch nie geprüft"

    val now = System.currentTimeMillis()
    val diffMinutes = ((now - timestamp).coerceAtLeast(0L)) / 60_000L
    if (diffMinutes < 1) return "Gerade eben"
    if (diffMinutes < 60) return "Vor $diffMinutes Min."

    val targetCal = Calendar.getInstance().apply { timeInMillis = timestamp }
    val todayCal = Calendar.getInstance().apply { timeInMillis = now }
    val timeFormat = SimpleDateFormat("HH:mm", Locale.GERMANY)
    val timeStr = timeFormat.format(Date(timestamp))

    val isToday = targetCal.get(Calendar.YEAR) == todayCal.get(Calendar.YEAR) &&
        targetCal.get(Calendar.DAY_OF_YEAR) == todayCal.get(Calendar.DAY_OF_YEAR)
    if (isToday) return "Heute, $timeStr Uhr"

    val yesterdayCal = Calendar.getInstance().apply {
        timeInMillis = now
        add(Calendar.DAY_OF_YEAR, -1)
    }
    val isYesterday = targetCal.get(Calendar.YEAR) == yesterdayCal.get(Calendar.YEAR) &&
        targetCal.get(Calendar.DAY_OF_YEAR) == yesterdayCal.get(Calendar.DAY_OF_YEAR)
    if (isYesterday) return "Gestern, $timeStr Uhr"

    val dateFormat = SimpleDateFormat("dd.MM.yyyy, HH:mm", Locale.GERMANY)
    return "\${dateFormat.format(Date(timestamp))} Uhr"
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/CheckDialogs.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Dialoge zum Hinzufügen/Umbenennen sowie fokussierter Auto-Create-Dialog für neue NFC-Sticker',
    content: `package com.leavingcheck.app.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.data.CheckItem

@Composable
fun AddOrRenameItemDialog(
    title: String,
    initialValue: String,
    confirmLabel: String,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    var text by remember(initialValue) { mutableStateOf(initialValue) }
    val focusRequester = remember { FocusRequester() }

    LaunchedEffect(Unit) {
        focusRequester.requestFocus()
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(
                value = text,
                onValueChange = { text = it },
                singleLine = true,
                label = { Text("Bezeichnung") },
                placeholder = { Text("z. B. Herd aus") },
                modifier = Modifier
                    .fillMaxWidth()
                    .focusRequester(focusRequester),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(
                    onDone = {
                        if (text.isNotBlank()) onConfirm(text)
                    }
                )
            )
        },
        confirmButton = {
            TextButton(
                enabled = text.isNotBlank(),
                onClick = { onConfirm(text) }
            ) {
                Text(confirmLabel)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Abbrechen")
            }
        }
    )
}

@Composable
fun NewNfcTagNameDialog(
    createdItem: CheckItem,
    onConfirmName: (String) -> Unit,
    onDismissKeepAutoName: () -> Unit
) {
    var text by remember(createdItem.id) { mutableStateOf("") }
    val focusRequester = remember { FocusRequester() }

    LaunchedEffect(createdItem.id) {
        focusRequester.requestFocus()
    }

    AlertDialog(
        onDismissRequest = onDismissKeepAutoName,
        title = { Text("Neuen NFC-Check benennen") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Sticker \${createdItem.nfcTagUid ?: ""} wurde erkannt und bereits als erledigt markiert.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    singleLine = true,
                    label = { Text("Name des Checks") },
                    placeholder = { Text("z. B. Wohnungstür") },
                    modifier = Modifier
                        .fillMaxWidth()
                        .focusRequester(focusRequester),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(
                        onDone = { onConfirmName(text) }
                    )
                )
                Text(
                    text = "Bei Abbruch bleibt der Eintrag unter „\${createdItem.title}“ gespeichert.",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        },
        confirmButton = {
            TextButton(onClick = { onConfirmName(text) }) {
                Text("Speichern")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismissKeepAutoName) {
                Text("Später")
            }
        }
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/SettingsBottomSheet.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Einstellungs-Menü mit Heim-WLAN-Karenzzeit (10 Min. Standard), Uhrzeit-Reset, Dark Mode, Kurzanleitung & GitHub-Link',
    content: `package com.leavingcheck.app.ui.components

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.BuildConfig
import com.leavingcheck.app.data.AppSettingsState
import com.leavingcheck.app.data.AppThemeMode
import com.leavingcheck.app.wifi.WifiSsidReader

private const val GITHUB_REPO_URL = "https://github.com/raphuchur/LeaveCheck"
private val MIN_AWAY_PRESETS = listOf(0, 5, 10, 15, 30, 60)
private val DAILY_TIME_PRESETS = listOf("00:00", "03:00", "04:00", "06:00", "23:00")

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun SettingsBottomSheet(
    settings: AppSettingsState,
    onSaveSsid: (String?) -> Unit,
    onToggleHomeWifiReset: (Boolean) -> Unit,
    onSelectMinAwayMinutes: (Int) -> Unit,
    onUpdateDailyTimeReset: (Boolean, String?) -> Unit,
    onSelectThemeMode: (AppThemeMode) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var ssidInput by remember(settings.homeWifiSsid) {
        mutableStateOf(settings.homeWifiSsid.orEmpty())
    }
    var customTimeInput by remember(settings.dailyResetTime) {
        mutableStateOf(settings.dailyResetTime)
    }
    var hasFineLocation by remember {
        mutableStateOf(WifiSsidReader.hasLocationPermission(context))
    }
    var hasBackgroundLocation by remember {
        mutableStateOf(WifiSsidReader.hasBackgroundLocationPermission(context))
    }
    var detectedHint by remember { mutableStateOf<String?>(null) }

    val backgroundPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasBackgroundLocation = granted
    }

    val foregroundPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        hasFineLocation = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            WifiSsidReader.hasLocationPermission(context)
        if (hasFineLocation) {
            val current = WifiSsidReader.readCurrentSsid(context)
            if (current != null) {
                ssidInput = current
                detectedHint = "Aktuelles WLAN erkannt: $current"
            } else {
                detectedHint = "Kein WLAN verbunden oder Standort-Schalter (GPS) deaktiviert."
            }
        }
    }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = "Einstellungen",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.SemiBold
            )

            // 1. Heim-WLAN & Rückkehr-Reset mit Karenzzeit
            SettingToggleRow(
                title = "Reset bei Rückkehr ins Heim-WLAN",
                description = "Setzt alle Haken erst dann zurück, wenn du nach einer Abwesenheit wieder im Heim-WLAN bist – niemals unterwegs.",
                checked = settings.homeWifiResetEnabled,
                onCheckedChange = onToggleHomeWifiReset
            )

            OutlinedTextField(
                value = ssidInput,
                onValueChange = { ssidInput = it },
                singleLine = true,
                label = { Text("Heim-WLAN-Name (SSID)") },
                placeholder = { Text("z. B. FRITZ!Box 7590") },
                leadingIcon = { Icon(Icons.Rounded.Wifi, contentDescription = null) },
                modifier = Modifier.fillMaxWidth()
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = {
                        if (!hasFineLocation) {
                            val perms = buildList {
                                add(Manifest.permission.ACCESS_FINE_LOCATION)
                                add(Manifest.permission.ACCESS_COARSE_LOCATION)
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                    add(Manifest.permission.NEARBY_WIFI_DEVICES)
                                }
                            }.toTypedArray()
                            foregroundPermissionLauncher.launch(perms)
                        } else {
                            val current = WifiSsidReader.readCurrentSsid(context)
                            if (current != null) {
                                ssidInput = current
                                detectedHint = "Aktuelles WLAN erkannt: $current"
                            } else {
                                detectedHint = "WLAN-Name nicht lesbar (WLAN & Standort prüfen)."
                            }
                        }
                    },
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(Icons.Rounded.MyLocation, contentDescription = null)
                    Text(" Aktuelles")
                }

                Button(
                    onClick = { onSaveSsid(ssidInput) },
                    enabled = ssidInput.isNotBlank(),
                    modifier = Modifier.weight(1f)
                ) {
                    Text("SSID speichern")
                }
            }

            if (detectedHint != null) {
                Text(
                    text = detectedHint!!,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.primary
                )
            }

            if (settings.homeWifiResetEnabled) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "Mindest-Abwesenheitszeit (Karenzzeit)",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Medium
                    )
                    Text(
                        text = "Verhindert einen ungewollten Reset bei Rückkehr, wenn du nur kurz den Müll rausgebracht hast.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        MIN_AWAY_PRESETS.forEach { minutes ->
                            val label = when (minutes) {
                                0 -> "Sofort"
                                60 -> "1 Std."
                                else -> "$minutes Min."
                            }
                            FilterChip(
                                selected = settings.minAwayMinutesForReset == minutes,
                                onClick = { onSelectMinAwayMinutes(minutes) },
                                label = { Text(label) }
                            )
                        }
                    }
                }
            }

            Text(
                text = "Warum Standortfreigabe? Android stuft den WLAN-Namen (SSID) als Standortdaten ein. LeavingCheck speichert kein GPS, sondern prüft lokal nur dein Heim-WLAN.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (hasFineLocation && !hasBackgroundLocation && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                TextButton(
                    onClick = {
                        backgroundPermissionLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                    }
                ) {
                    Text("Hintergrund-Standort für WorkManager freigeben")
                }
            }

            HorizontalDivider()

            // 2. Täglicher Reset zu einer festen Uhrzeit
            SettingToggleRow(
                title = "Täglicher Reset zur festen Uhrzeit",
                description = "Setzt alle Haken einmal täglich ab der eingestellten Uhrzeit automatisch zurück – unabhängig vom WLAN. Zeitstempel bleiben erhalten.",
                checked = settings.dailyTimeResetEnabled,
                onCheckedChange = { enabled -> onUpdateDailyTimeReset(enabled, null) }
            )

            if (settings.dailyTimeResetEnabled) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    DAILY_TIME_PRESETS.forEach { preset ->
                        FilterChip(
                            selected = settings.dailyResetTime == preset,
                            onClick = {
                                customTimeInput = preset
                                onUpdateDailyTimeReset(true, preset)
                            },
                            label = { Text("$preset Uhr") }
                        )
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = customTimeInput,
                        onValueChange = { customTimeInput = it },
                        singleLine = true,
                        label = { Text("Eigene Uhrzeit (HH:MM)") },
                        placeholder = { Text("04:00") },
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedButton(
                        onClick = { onUpdateDailyTimeReset(true, customTimeInput.trim()) }
                    ) {
                        Text("Übernehmen")
                    }
                }
            }

            HorizontalDivider()

            // 3. Dark Mode / Erscheinungsbild
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "Erscheinungsbild (Dark Mode)",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = "Wechselt zwischen dem Android-Systemdesign, hellem oder dunklem Modus.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(
                        AppThemeMode.SYSTEM to "System",
                        AppThemeMode.LIGHT to "Hell",
                        AppThemeMode.DARK to "Dunkel"
                    ).forEach { (mode, label) ->
                        FilterChip(
                            selected = settings.themeMode == mode,
                            onClick = { onSelectThemeMode(mode) },
                            label = { Text(label) }
                        )
                    }
                }
            }

            HorizontalDivider()

            // 4. Kurzanleitung direkt in der App
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "Kurzanleitung",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = "• Tippe auf einen Punkt oder halte einen NFC-Sticker ans Gerät, um ihn sofort abzuhaken.\\n" +
                        "• Unbekannte NFC-Sticker legen automatisch einen neuen Prüfpunkt an.\\n" +
                        "• Homescreen-Widget: Lang auf den Startbildschirm tippen → Widgets → LeavingCheck (2×1 bis 4×2).\\n" +
                        "• Der Reset entfernt nur die Haken – der letzte Zeitstempel bleibt als Historie sichtbar.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            // 5. GitHub-Link & Version
            OutlinedButton(
                onClick = {
                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(GITHUB_REPO_URL))
                    context.startActivity(intent)
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Rounded.Code, contentDescription = null)
                Text("  GitHub: raphuchur/LeaveCheck")
            }

            Text(
                text = "LeavingCheck Version \${BuildConfig.VERSION_NAME}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Spacer(modifier = Modifier.height(16.dp))
        }
    }
}

@Composable
private fun SettingToggleRow(
    title: String,
    description: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.Top
    ) {
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Medium
            )
            Text(
                text = description,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/screens/MainScreen.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Material-3-Hauptbildschirm mit Status-Karte, Checkliste, Reset-, Settings-Button und FAB',
    content: `package com.leavingcheck.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.ui.components.AddOrRenameItemDialog
import com.leavingcheck.app.ui.components.CheckItemRow
import com.leavingcheck.app.ui.components.NewNfcTagNameDialog
import com.leavingcheck.app.ui.components.SettingsBottomSheet
import com.leavingcheck.app.ui.components.StatusSummaryCard
import com.leavingcheck.app.viewmodel.LeavingCheckViewModel
import kotlinx.coroutines.flow.collectLatest

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainScreen(viewModel: LeavingCheckViewModel) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    var showAddDialog by remember { mutableStateOf(false) }
    var renameTarget by remember { mutableStateOf<CheckItem?>(null) }
    var showSettingsSheet by remember { mutableStateOf(false) }

    LaunchedEffect(viewModel) {
        viewModel.snackbarMessages.collectLatest { message ->
            snackbarHostState.showSnackbar(message)
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = "LeavingCheck",
                        fontWeight = FontWeight.SemiBold
                    )
                },
                actions = {
                    IconButton(onClick = viewModel::onManualReset) {
                        Icon(
                            imageVector = Icons.Rounded.Refresh,
                            contentDescription = "Alle Punkte zurücksetzen"
                        )
                    }
                    IconButton(onClick = { showSettingsSheet = true }) {
                        Icon(
                            imageVector = Icons.Rounded.Settings,
                            contentDescription = "Einstellungen"
                        )
                    }
                }
            )
        },
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        floatingActionButton = {
            FloatingActionButton(onClick = { showAddDialog = true }) {
                Icon(
                    imageVector = Icons.Rounded.Add,
                    contentDescription = "Prüfpunkt hinzufügen"
                )
            }
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(
                start = 16.dp,
                end = 16.dp,
                top = 8.dp,
                bottom = 88.dp
            ),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item(key = "status_summary_card") {
                StatusSummaryCard(
                    checkedCount = uiState.checkedCount,
                    totalCount = uiState.totalCount,
                    modifier = Modifier.padding(bottom = 6.dp)
                )
            }

            items(items = uiState.items, key = { it.id }) { item ->
                CheckItemRow(
                    item = item,
                    onToggle = { viewModel.onToggleItem(item.id) },
                    onRenameClick = { renameTarget = item },
                    onUnlinkNfcClick = { viewModel.onUnlinkNfcTag(item.id) },
                    onDeleteClick = { viewModel.onDeleteItem(item.id) }
                )
            }
        }
    }

    if (showAddDialog) {
        AddOrRenameItemDialog(
            title = "Neuer Prüfpunkt",
            initialValue = "",
            confirmLabel = "Hinzufügen",
            onDismiss = { showAddDialog = false },
            onConfirm = { newTitle ->
                viewModel.onAddItem(newTitle)
                showAddDialog = false
            }
        )
    }

    renameTarget?.let { target ->
        AddOrRenameItemDialog(
            title = "Prüfpunkt umbenennen",
            initialValue = target.title,
            confirmLabel = "Speichern",
            onDismiss = { renameTarget = null },
            onConfirm = { newTitle ->
                viewModel.onRenameItem(target.id, newTitle)
                renameTarget = null
            }
        )
    }

    uiState.pendingNewNfcItem?.let { created ->
        NewNfcTagNameDialog(
            createdItem = created,
            onConfirmName = viewModel::onConfirmNewNfcItemName,
            onDismissKeepAutoName = viewModel::onDismissNewNfcItemDialog
        )
    }

    if (showSettingsSheet) {
        SettingsBottomSheet(
            settings = uiState.settings,
            onSaveSsid = viewModel::onSaveHomeWifiSsid,
            onToggleHomeWifiReset = viewModel::onToggleHomeWifiReset,
            onSelectMinAwayMinutes = viewModel::onSelectMinAwayMinutes,
            onUpdateDailyTimeReset = viewModel::onUpdateDailyTimeReset,
            onSelectThemeMode = viewModel::onSelectThemeMode,
            onDismiss = { showSettingsSheet = false }
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/LeavingCheckApplication.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Application-Klasse mit Singleton-Repository und WorkManager-Planung beim App-Start',
    content: `package com.leavingcheck.app

import android.app.Application
import com.leavingcheck.app.data.LeavingCheckRepository
import com.leavingcheck.app.wifi.HomeWifiWorkScheduler

class LeavingCheckApplication : Application() {

    lateinit var repository: LeavingCheckRepository
        private set

    override fun onCreate() {
        super.onCreate()
        repository = LeavingCheckRepository(this)
        HomeWifiWorkScheduler.schedule(this)
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/MainActivity.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'MainActivity mit Theme-Observer, NFC ForegroundDispatch, onCreate/onNewIntent und HomeWifiMonitor',
    content: `package com.leavingcheck.app

import android.app.PendingIntent
import android.content.Intent
import android.nfc.NfcAdapter
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.leavingcheck.app.nfc.HapticFeedbackHelper
import com.leavingcheck.app.nfc.NfcTagParser
import com.leavingcheck.app.ui.screens.MainScreen
import com.leavingcheck.app.ui.theme.LeavingCheckTheme
import com.leavingcheck.app.viewmodel.LeavingCheckViewModel
import com.leavingcheck.app.wifi.HomeWifiMonitor

class MainActivity : ComponentActivity() {

    private val viewModel: LeavingCheckViewModel by viewModels {
        LeavingCheckViewModel.Factory((application as LeavingCheckApplication).repository)
    }

    private var nfcAdapter: NfcAdapter? = null
    private lateinit var homeWifiMonitor: HomeWifiMonitor

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        nfcAdapter = NfcAdapter.getDefaultAdapter(this)
        homeWifiMonitor = HomeWifiMonitor(
            context = this,
            repository = (application as LeavingCheckApplication).repository,
            onAutoResetTriggered = { reason ->
                runOnUiThread { viewModel.onAutoResetOccurred(reason) }
            }
        )

        if (savedInstanceState == null) {
            processNfcIntent(intent)
        }

        setContent {
            val uiState by viewModel.uiState.collectAsStateWithLifecycle()
            LeavingCheckTheme(themeMode = uiState.settings.themeMode) {
                MainScreen(viewModel = viewModel)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        enableNfcForegroundDispatch()
        homeWifiMonitor.start()
    }

    override fun onPause() {
        disableNfcForegroundDispatch()
        homeWifiMonitor.stop()
        super.onPause()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        processNfcIntent(intent)
    }

    private fun processNfcIntent(intent: Intent?) {
        val tagUidHex = NfcTagParser.extractTagUidHex(intent) ?: return
        viewModel.onNfcTagScanned(tagUidHex) {
            HapticFeedbackHelper.vibrateNfcConfirmation(this)
        }
    }

    private fun enableNfcForegroundDispatch() {
        val adapter = nfcAdapter ?: return
        if (!adapter.isEnabled) return

        val nfcIntent = Intent(this, javaClass).apply {
            addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }

        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }

        val pendingIntent = PendingIntent.getActivity(this, 0, nfcIntent, flags)
        adapter.enableForegroundDispatch(this, pendingIntent, null, null)
    }

    private fun disableNfcForegroundDispatch() {
        runCatching {
            nfcAdapter?.disableForegroundDispatch(this)
        }
    }
}
`,
  },
];
