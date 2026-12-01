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
import com.leavingcheck.app.i18n.LANGUAGE_SYSTEM
import com.leavingcheck.app.i18n.LanguageOption
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.update.AppUpdateManager
import com.leavingcheck.app.update.AppUpdateStatus
import com.leavingcheck.app.update.ReleaseUpdateInfo
import com.leavingcheck.app.wifi.WifiSsidReader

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
    availableLanguages: List<LanguageOption>,
    systemLanguageName: String,
    onSelectLanguage: (String) -> Unit,
    onToggleAutoUpdateCheck: (Boolean) -> Unit,
    onCheckForUpdates: () -> Unit,
    onDownloadUpdate: (ReleaseUpdateInfo) -> Unit,
    onCancelUpdateDownload: () -> Unit,
    onInstallUpdate: () -> Unit,
    onRestartTutorial: () -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val strings = LocalAppStrings.current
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
            detectedHint = strings.format("settings.wifi_detected", "ssid" to current)
        } else {
            detectedHint = strings["settings.wifi_not_readable"]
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
                text = strings["settings.title"],
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.SemiBold
            )

            // 1. Mehrere Zuhause & Heim-WLANs verwalten
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = strings["settings.homes_title"],
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = strings["settings.homes_desc"],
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
                                        strings["settings.no_wifi_saved"]
                                    } else {
                                        strings.format(
                                            "settings.wifi_count",
                                            "count" to editingHome.wifiSsids.size
                                        )
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            if (homes.size > 1) {
                                IconButton(onClick = { onDeleteHome(editingHome.id) }) {
                                    Icon(
                                        imageVector = Icons.Rounded.DeleteOutline,
                                        contentDescription = strings["settings.delete_home_cd"],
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
                                                contentDescription = strings["settings.remove_wifi_cd"],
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
                            label = {
                                Text(
                                    strings.format(
                                        "settings.wifi_input_label",
                                        "home" to editingHome.name
                                    )
                                )
                            },
                            placeholder = { Text(strings["settings.wifi_input_placeholder"]) },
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
                                Text(" ${strings["settings.wifi_current_btn"]}")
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
                                Text(strings["settings.wifi_save_btn"])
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
                            text = strings["settings.new_home_title"],
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold
                        )
                        OutlinedTextField(
                            value = newHomeName,
                            onValueChange = { newHomeName = it },
                            singleLine = true,
                            label = { Text(strings["settings.new_home_name_label"]) },
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = newHomeWifi,
                            onValueChange = { newHomeWifi = it },
                            singleLine = true,
                            label = { Text(strings["settings.new_home_wifi_label"]) },
                            placeholder = { Text(strings["settings.new_home_wifi_placeholder"]) },
                            trailingIcon = {
                                IconButton(onClick = { requestCurrentSsid("newHome") }) {
                                    Icon(
                                        imageVector = Icons.Rounded.MyLocation,
                                        contentDescription = strings["settings.use_current_wifi_cd"]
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
                                text = strings["settings.add_starter_items"],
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
                            Text("  ${strings["settings.add_home_btn"]}")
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
                title = strings["settings.wifi_reset_title"],
                description = strings["settings.wifi_reset_desc"],
                checked = settings.homeWifiResetEnabled,
                onCheckedChange = onToggleHomeWifiReset
            )

            if (settings.homeWifiResetEnabled) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = strings["settings.grace_period_title"],
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Medium
                    )
                    Text(
                        text = strings["settings.grace_period_desc"],
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        MIN_AWAY_PRESETS.forEach { minutes ->
                            val label = when (minutes) {
                                0 -> strings["settings.grace_immediate"]
                                60 -> strings["settings.grace_hour"]
                                else -> strings.format("settings.grace_minutes", "minutes" to minutes)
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
                text = strings["settings.location_note"],
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (hasFineLocation && !hasBackgroundLocation && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                TextButton(
                    onClick = {
                        backgroundPermissionLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                    }
                ) {
                    Text(strings["settings.bg_location_btn"])
                }
            }

            HorizontalDivider()

            // 3. Täglicher Reset zu einer festen Uhrzeit
            SettingToggleRow(
                title = strings["settings.daily_reset_title"],
                description = strings["settings.daily_reset_desc"],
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
                            label = { Text(strings.format("settings.daily_time_chip", "time" to preset)) }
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
                        label = { Text(strings["settings.daily_time_label"]) },
                        placeholder = { Text("04:00") },
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedButton(
                        onClick = { onUpdateDailyTimeReset(true, customTimeInput.trim()) }
                    ) {
                        Text(strings["settings.daily_time_apply"])
                    }
                }
            }

            HorizontalDivider()

            // 4. Dark Mode / Erscheinungsbild
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = strings["settings.theme_title"],
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = strings["settings.theme_desc"],
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(
                        AppThemeMode.SYSTEM to strings["settings.theme_system"],
                        AppThemeMode.LIGHT to strings["settings.theme_light"],
                        AppThemeMode.DARK to strings["settings.theme_dark"]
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

            // 5. Sprache (System + alle Sprachdateien aus locales/)
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = strings["settings.language_title"],
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = strings["settings.language_desc"],
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FilterChip(
                        selected = settings.languageCode == LANGUAGE_SYSTEM,
                        onClick = { onSelectLanguage(LANGUAGE_SYSTEM) },
                        label = {
                            Text(
                                strings.format(
                                    "settings.language_system",
                                    "language" to systemLanguageName
                                )
                            )
                        }
                    )
                    availableLanguages.forEach { lang ->
                        FilterChip(
                            selected = settings.languageCode == lang.code,
                            onClick = { onSelectLanguage(lang.code) },
                            label = { Text(lang.nativeName) }
                        )
                    }
                }
            }

            HorizontalDivider()

            // 6. Kurzanleitung direkt in der App
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = strings["settings.guide_title"],
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = strings["settings.guide_bullets"],
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                OutlinedButton(
                    onClick = onRestartTutorial,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Rounded.PlayArrow, contentDescription = null)
                    Text("  ${strings["settings.replay_tutorial_btn"]}")
                }
            }

            HorizontalDivider()

            // 7. App-Updates über GitHub Releases
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = strings["settings.updates_title"],
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold
                )

                val lastCheckLabel = settings.lastUpdateCheckTimestamp?.let { ts ->
                    strings.formatUpdateCheckTimestamp(ts)
                } ?: strings["settings.updates_never_checked"]

                Text(
                    text = strings.format(
                        "settings.updates_installed_version",
                        "version" to BuildConfig.VERSION_NAME,
                        "lastCheck" to lastCheckLabel
                    ),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                SettingToggleRow(
                    title = strings["settings.updates_auto_title"],
                    description = strings["settings.updates_auto_desc"],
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
                                text = strings["settings.updates_checking"],
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    is AppUpdateStatus.UpToDate -> {
                        Text(
                            text = strings.format(
                                "settings.updates_up_to_date",
                                "version" to updateStatus.currentVersion
                            ),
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
                                    text = strings.format(
                                        "settings.updates_available_title",
                                        "version" to updateStatus.release.versionName
                                    ),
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
                                        Text("  ${strings["settings.updates_download_apk_btn"]}")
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
                                        Text(strings["settings.updates_github_btn"])
                                    }
                                }
                            }
                        }
                    }

                    is AppUpdateStatus.Downloading -> {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            val pct = updateStatus.progressPercent?.let { "$it %" }
                                ?: strings["settings.updates_downloading_fallback"]
                            val sizeInfo = if (updateStatus.totalBytes > 0L) {
                                "${strings.formatBytesMb(updateStatus.downloadedBytes)} / ${strings.formatBytesMb(updateStatus.totalBytes)}"
                            } else {
                                strings.formatBytesMb(updateStatus.downloadedBytes)
                            }
                            Text(
                                text = strings.format(
                                    "settings.updates_downloading",
                                    "version" to updateStatus.release.versionName,
                                    "percent" to pct,
                                    "size" to sizeInfo
                                ),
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
                                Text(strings["settings.updates_cancel_download"])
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
                                    "  ${strings["settings.updates_allow_install"]}"
                                } else {
                                    "  ${strings.format("settings.updates_install_version", "version" to updateStatus.release.versionName)}"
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
                        Text("  ${strings["settings.updates_check_btn"]}")
                    }
                }
            }

            HorizontalDivider()

            // 8. GitHub-Link & Version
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
                text = strings.format(
                    "settings.version_footer",
                    "version" to BuildConfig.VERSION_NAME
                ),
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
