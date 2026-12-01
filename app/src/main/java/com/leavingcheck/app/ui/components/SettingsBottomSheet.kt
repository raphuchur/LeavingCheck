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

private const val GITHUB_REPO_URL = "https://github.com/raphuchur/LeavingCheck"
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
                    text = "• Tippe auf einen Punkt oder halte einen NFC-Sticker ans Gerät, um ihn sofort abzuhaken.\n" +
                        "• Unbekannte NFC-Sticker legen automatisch einen neuen Prüfpunkt an.\n" +
                        "• Homescreen-Widget: Lang auf den Startbildschirm tippen → Widgets → LeavingCheck (2×1 bis 4×2).\n" +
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
