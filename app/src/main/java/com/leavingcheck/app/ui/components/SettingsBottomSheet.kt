package com.leavingcheck.app.ui.components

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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.InstallMobile
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.InputChip
import androidx.compose.material3.LinearProgressIndicator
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.BuildConfig
import com.leavingcheck.app.data.AppSettingsState
import com.leavingcheck.app.data.AppThemeMode
import com.leavingcheck.app.data.HomeProfile
import com.leavingcheck.app.update.AppUpdateManager
import com.leavingcheck.app.update.AppUpdateStatus
import com.leavingcheck.app.update.ReleaseUpdateInfo
import com.leavingcheck.app.wifi.WifiSsidReader
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private const val GITHUB_REPO_URL = "https://github.com/raphuchur/LeavingCheck"
private val MIN_AWAY_PRESETS = listOf(0, 5, 10, 15, 30, 60)
private val DAILY_TIME_PRESETS = listOf("00:00", "03:00", "04:00", "06:00", "23:00")

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun SettingsBottomSheet(
    homes: List<HomeProfile>,
    activeHomeId: String,
    settings: AppSettingsState,
    updateStatus: AppUpdateStatus,
    onSelectHome: (String) -> Unit,
    onAddHome: (name: String, initialSsid: String?, addStarterItems: Boolean) -> Unit,
    onDeleteHome: (String) -> Unit,
    onAddWifiSsidToHome: (homeId: String, ssid: String) -> Unit,
    onRemoveWifiSsidFromHome: (homeId: String, ssid: String) -> Unit,
    onToggleHomeWifiReset: (Boolean) -> Unit,
    onSelectMinAwayMinutes: (Int) -> Unit,
    onUpdateDailyTimeReset: (Boolean, String?) -> Unit,
    onSelectThemeMode: (AppThemeMode) -> Unit,
    onToggleAutoUpdateCheck: (Boolean) -> Unit,
    onCheckForUpdates: () -> Unit,
    onDownloadUpdate: (ReleaseUpdateInfo) -> Unit,
    onCancelUpdateDownload: () -> Unit,
    onInstallUpdate: () -> Unit,
    onRestartTutorial: () -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var selectedHomeIdForEdit by remember(activeHomeId, homes) {
        mutableStateOf(homes.firstOrNull { it.id == activeHomeId }?.id ?: homes.first().id)
    }
    var ssidInput by remember { mutableStateOf("") }
    var newHomeName by remember { mutableStateOf("") }
    var newHomeWifi by remember { mutableStateOf("") }
    var addStarterItems by remember { mutableStateOf(true) }
    var detectTarget by remember { mutableStateOf("existing") } // "existing" | "newHome"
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

    val editingHome = homes.firstOrNull { it.id == selectedHomeIdForEdit } ?: homes.first()

    val backgroundPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasBackgroundLocation = granted
    }

    val applyDetectedSsid: () -> Unit = {
        val current = WifiSsidReader.readCurrentSsid(context)
        if (current != null) {
            if (detectTarget == "newHome") {
                newHomeWifi = current
            } else {
                ssidInput = current
            }
            detectedHint = "Aktuelles WLAN erkannt: $current"
        } else {
            detectedHint = "WLAN-Name nicht lesbar (WLAN & Standort-Schalter prüfen)."
        }
    }

    val foregroundPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        hasFineLocation = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            WifiSsidReader.hasLocationPermission(context)
        if (hasFineLocation) {
            applyDetectedSsid()
        }
    }

    fun requestCurrentSsid(target: String) {
        detectTarget = target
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
            applyDetectedSsid()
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

            // 1. Mehrere Zuhause & Heim-WLANs verwalten
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Meine Zuhause & Heim-WLANs",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "Jedes Zuhause hat eine eigene Checkliste und eigene Heim-WLANs. Beim Wechsel ins jeweilige WLAN oder per NFC schaltet LeavingCheck automatisch um.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    homes.forEach { home ->
                        FilterChip(
                            selected = home.id == editingHome.id,
                            onClick = {
                                selectedHomeIdForEdit = home.id
                                onSelectHome(home.id)
                            },
                            leadingIcon = {
                                Icon(
                                    imageVector = Icons.Rounded.Home,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = home.name,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        )
                    }
                }

                // Detail-Karte für das ausgewählte Zuhause
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f)
                    )
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = editingHome.name,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Text(
                                    text = if (editingHome.wifiSsids.isEmpty()) {
                                        "Noch kein Heim-WLAN hinterlegt"
                                    } else {
                                        "${editingHome.wifiSsids.size} Heim-WLAN(s) verknüpft"
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            if (homes.size > 1) {
                                IconButton(onClick = { onDeleteHome(editingHome.id) }) {
                                    Icon(
                                        imageVector = Icons.Rounded.DeleteOutline,
                                        contentDescription = "Zuhause löschen",
                                        tint = MaterialTheme.colorScheme.error
                                    )
                                }
                            }
                        }

                        if (editingHome.wifiSsids.isNotEmpty()) {
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                editingHome.wifiSsids.forEach { ssid ->
                                    InputChip(
                                        selected = false,
                                        onClick = { onRemoveWifiSsidFromHome(editingHome.id, ssid) },
                                        leadingIcon = {
                                            Icon(
                                                imageVector = Icons.Rounded.Wifi,
                                                contentDescription = null,
                                                modifier = Modifier.size(16.dp)
                                            )
                                        },
                                        trailingIcon = {
                                            Icon(
                                                imageVector = Icons.Rounded.Close,
                                                contentDescription = "WLAN entfernen",
                                                modifier = Modifier.size(16.dp)
                                            )
                                        },
                                        label = { Text(ssid) }
                                    )
                                }
                            }
                        }

                        OutlinedTextField(
                            value = ssidInput,
                            onValueChange = { ssidInput = it },
                            singleLine = true,
                            label = { Text("WLAN für „${editingHome.name}“ hinzufügen") },
                            placeholder = { Text("z. B. FRITZ!Box 7590") },
                            leadingIcon = { Icon(Icons.Rounded.Wifi, contentDescription = null) },
                            modifier = Modifier.fillMaxWidth()
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { requestCurrentSsid("existing") },
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Rounded.MyLocation, contentDescription = null)
                                Text(" Aktuelles")
                            }

                            Button(
                                onClick = {
                                    if (ssidInput.isNotBlank()) {
                                        onAddWifiSsidToHome(editingHome.id, ssidInput)
                                        ssidInput = ""
                                    }
                                },
                                enabled = ssidInput.isNotBlank(),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("WLAN speichern")
                            }
                        }
                    }
                }

                // Neues Zuhause anlegen
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.surface
                    )
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Neues Zuhause anlegen",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold
                        )
                        OutlinedTextField(
                            value = newHomeName,
                            onValueChange = { newHomeName = it },
                            singleLine = true,
                            label = { Text("Name (z. B. Bei Freundin)") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = newHomeWifi,
                            onValueChange = { newHomeWifi = it },
                            singleLine = true,
                            label = { Text("Heim-WLAN (optional)") },
                            placeholder = { Text("z. B. Vodafone-Julia") },
                            trailingIcon = {
                                IconButton(onClick = { requestCurrentSsid("newHome") }) {
                                    Icon(
                                        imageVector = Icons.Rounded.MyLocation,
                                        contentDescription = "Aktuelles WLAN übernehmen"
                                    )
                                }
                            },
                            modifier = Modifier.fillMaxWidth()
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Checkbox(
                                checked = addStarterItems,
                                onCheckedChange = { addStarterItems = it }
                            )
                            Text(
                                text = "Standard-Prüfpunkte mit anlegen",
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                        Button(
                            onClick = {
                                if (newHomeName.isNotBlank()) {
                                    onAddHome(newHomeName, newHomeWifi.takeIf { it.isNotBlank() }, addStarterItems)
                                    newHomeName = ""
                                    newHomeWifi = ""
                                }
                            },
                            enabled = newHomeName.isNotBlank(),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                            Text("  Zuhause hinzufügen")
                        }
                    }
                }

                if (detectedHint != null) {
                    Text(
                        text = detectedHint!!,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            HorizontalDivider()

            // 2. Rückkehr-Reset mit Karenzzeit (pro Zuhause einzeln)
            SettingToggleRow(
                title = "Reset bei Rückkehr ins Heim-WLAN",
                description = "Setzt bei Rückkehr nach einer Abwesenheit nur das jeweilige Zuhause zurück – niemals unterwegs.",
                checked = settings.homeWifiResetEnabled,
                onCheckedChange = onToggleHomeWifiReset
            )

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
                text = "Warum Standortfreigabe? Android stuft den WLAN-Namen (SSID) als Standortdaten ein. LeavingCheck speichert kein GPS, sondern prüft lokal nur deine hinterlegten Heim-WLANs.",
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

            // 3. Täglicher Reset zu einer festen Uhrzeit
            SettingToggleRow(
                title = "Täglicher Reset zur festen Uhrzeit",
                description = "Setzt alle Zuhause einmal täglich ab der eingestellten Uhrzeit automatisch zurück – unabhängig vom WLAN. Zeitstempel bleiben erhalten.",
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

            // 4. Dark Mode / Erscheinungsbild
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

            // 5. Kurzanleitung direkt in der App
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "Kurzanleitung",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = "• Lege oben beliebig viele Zuhause (z. B. Mein Zuhause & Bei Freundin) mit eigenen Heim-WLANs an.\n" +
                        "• Beschriebene NFC-Tags speichern Prüfpunkt-Name, Zuhause-Kennung und App-Start (AAR) – auch auf einem zweiten Handy sofort offline nutzbar.\n" +
                        "• Beim Wechsel ins jeweilige Heim-WLAN schaltet LeavingCheck automatisch um und setzt nach Ablauf der Karenzzeit nur dieses Zuhause zurück.\n" +
                        "• Homescreen-Widget: Lang auf den Startbildschirm tippen → Widgets → LeavingCheck (2×1 bis 4×2).",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                OutlinedButton(
                    onClick = onRestartTutorial,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Rounded.PlayArrow, contentDescription = null)
                    Text("  Tutorial erneut anzeigen (5 Schritte)")
                }
            }

            HorizontalDivider()

            // 6. App-Updates über GitHub Releases
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "App-Updates (GitHub Releases)",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold
                )

                val lastCheckLabel = settings.lastUpdateCheckTimestamp?.let { ts ->
                    val formatted = SimpleDateFormat("dd.MM., HH:mm", Locale.GERMANY).format(Date(ts))
                    "Zuletzt geprüft: $formatted Uhr"
                } ?: "Noch nicht geprüft"

                Text(
                    text = "Installierte Version: v${BuildConfig.VERSION_NAME} · $lastCheckLabel",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                SettingToggleRow(
                    title = "Automatisch nach Updates suchen",
                    description = "Prüft beim App-Start max. 1× täglich auf neue GitHub-Releases. Nicht mehr benötigte APKs werden automatisch aus dem Cache gelöscht.",
                    checked = settings.autoUpdateCheckEnabled,
                    onCheckedChange = onToggleAutoUpdateCheck
                )

                when (updateStatus) {
                    is AppUpdateStatus.Checking -> {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp
                            )
                            Text(
                                text = "Suche nach neuem GitHub-Release …",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    is AppUpdateStatus.UpToDate -> {
                        Text(
                            text = "✓ LeavingCheck v${updateStatus.currentVersion} ist auf dem neuesten Stand.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }

                    is AppUpdateStatus.UpdateAvailable -> {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            colors = CardDefaults.cardColors(
                                containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)
                            )
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = "Neue Version v${updateStatus.release.versionName} verfügbar",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = MaterialTheme.colorScheme.onPrimaryContainer
                                )
                                Text(
                                    text = updateStatus.release.releaseNotes,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.85f)
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Button(
                                        onClick = { onDownloadUpdate(updateStatus.release) },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(
                                            Icons.Rounded.Download,
                                            contentDescription = null,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Text("  APK laden")
                                    }
                                    OutlinedButton(
                                        onClick = {
                                            val target = updateStatus.release.htmlUrl
                                            if (AppUpdateManager.isAllowedGitHubUrl(target)) {
                                                context.startActivity(
                                                    Intent(Intent.ACTION_VIEW, Uri.parse(target))
                                                )
                                            }
                                        }
                                    ) {
                                        Text("GitHub")
                                    }
                                }
                            }
                        }
                    }

                    is AppUpdateStatus.Downloading -> {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            val pct = updateStatus.progressPercent?.let { "$it %" } ?: "Lädt …"
                            val sizeInfo = if (updateStatus.totalBytes > 0L) {
                                "${formatBytesMb(updateStatus.downloadedBytes)} / ${formatBytesMb(updateStatus.totalBytes)}"
                            } else {
                                formatBytesMb(updateStatus.downloadedBytes)
                            }
                            Text(
                                text = "Lade v${updateStatus.release.versionName}: $pct · $sizeInfo",
                                style = MaterialTheme.typography.bodySmall
                            )
                            if (updateStatus.progressPercent != null) {
                                LinearProgressIndicator(
                                    progress = { (updateStatus.progressPercent / 100f).coerceIn(0f, 1f) },
                                    modifier = Modifier.fillMaxWidth()
                                )
                            } else {
                                LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                            }
                            OutlinedButton(
                                onClick = onCancelUpdateDownload,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Download abbrechen")
                            }
                        }
                    }

                    is AppUpdateStatus.ReadyToInstall -> {
                        Button(
                            onClick = onInstallUpdate,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(
                                Icons.Rounded.InstallMobile,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                if (updateStatus.needsInstallPermission) {
                                    "  Installation aus dieser Quelle erlauben"
                                } else {
                                    "  Update v${updateStatus.release.versionName} installieren"
                                }
                            )
                        }
                    }

                    is AppUpdateStatus.Error -> {
                        Text(
                            text = updateStatus.message,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.error
                        )
                    }

                    AppUpdateStatus.Idle -> Unit
                }

                if (updateStatus !is AppUpdateStatus.Downloading && updateStatus !is AppUpdateStatus.Checking) {
                    OutlinedButton(
                        onClick = onCheckForUpdates,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Rounded.SystemUpdate, contentDescription = null)
                        Text("  Nach Updates suchen")
                    }
                }
            }

            HorizontalDivider()

            // 7. GitHub-Link & Version
            OutlinedButton(
                onClick = {
                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(GITHUB_REPO_URL))
                    context.startActivity(intent)
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Rounded.Code, contentDescription = null)
                Text("  GitHub: raphuchur/LeavingCheck")
            }

            Text(
                text = "LeavingCheck Version ${BuildConfig.VERSION_NAME}",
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
