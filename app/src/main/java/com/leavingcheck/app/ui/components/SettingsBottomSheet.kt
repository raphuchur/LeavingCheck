package com.leavingcheck.app.ui.components

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Backup
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.HelpOutline
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.InstallMobile
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.SaveAlt
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material.icons.rounded.UploadFile
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.AlertDialog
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
import androidx.compose.material3.RadioButton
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.BuildConfig
import com.leavingcheck.app.data.AppSettingsState
import com.leavingcheck.app.data.AppThemeMode
import com.leavingcheck.app.data.BackupFileManager
import com.leavingcheck.app.data.BackupImportMode
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.data.HomeProfile
import com.leavingcheck.app.data.LeavingCheckBackup
import com.leavingcheck.app.i18n.AppStrings
import com.leavingcheck.app.i18n.LANGUAGE_SYSTEM
import com.leavingcheck.app.i18n.LanguageOption
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.update.AppUpdateManager
import com.leavingcheck.app.update.AppUpdateStatus
import com.leavingcheck.app.update.ReleaseUpdateInfo
import com.leavingcheck.app.wifi.WifiSsidReader
import java.text.DateFormat
import java.util.Date
import java.util.Locale

private const val GITHUB_REPO_URL = "https://github.com/raphuchur/LeavingCheck"
private val MIN_AWAY_PRESETS = listOf(0, 5, 10, 15, 30, 60)
private val DAILY_TIME_PRESETS = listOf("00:00", "03:00", "04:00", "06:00", "23:00")

enum class SettingsDestination {
    OVERVIEW,
    HOMES,
    AUTO_RESET,
    APPEARANCE,
    BACKUP,
    UPDATES_HELP
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun SettingsBottomSheet(
    homes: List<HomeProfile>,
    allItems: List<CheckItem>,
    activeHomeId: String,
    settings: AppSettingsState,
    updateStatus: AppUpdateStatus,
    pendingBackupImport: LeavingCheckBackup?,
    initialDestination: SettingsDestination = SettingsDestination.OVERVIEW,
    initialExpandNewHome: Boolean = false,
    onSelectHome: (String) -> Unit,
    onAddHome: (name: String, initialSsid: String?, addStarterItems: Boolean) -> Unit,
    onRenameHome: (homeId: String, newName: String) -> Unit,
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
    onShareBackup: () -> Unit,
    onSaveBackupToUri: (Uri) -> Unit,
    onImportBackupUriSelected: (Uri) -> Unit,
    onConfirmBackupImport: (mode: BackupImportMode, applySettingsOnMerge: Boolean) -> Unit,
    onDismissPendingBackupImport: () -> Unit,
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

    var currentDestination by remember(initialDestination) { mutableStateOf(initialDestination) }
    var showNewHomeForm by remember(initialExpandNewHome) { mutableStateOf(initialExpandNewHome) }
    var showGuideExpanded by remember { mutableStateOf(false) }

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
    var renameHomeTarget by remember { mutableStateOf<HomeProfile?>(null) }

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

    val createBackupDocumentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) {
            onSaveBackupToUri(uri)
        }
    }

    val openBackupDocumentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            onImportBackupUriSelected(uri)
        }
    }

    val createBackupDocumentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) {
            onSaveBackupToUri(uri)
        }
    }

    val openBackupDocumentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            onImportBackupUriSelected(uri)
        }
    }

    BackHandler(enabled = currentDestination != SettingsDestination.OVERVIEW) {
        currentDestination = SettingsDestination.OVERVIEW
    }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
        ) {
            // Persistent sheet header with Back button in submenus and Close button
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                if (currentDestination != SettingsDestination.OVERVIEW) {
                    IconButton(
                        onClick = { currentDestination = SettingsDestination.OVERVIEW }
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = strings["settings.back_cd"]
                        )
                    }
                }

                Text(
                    text = when (currentDestination) {
                        SettingsDestination.OVERVIEW -> strings["settings.title"]
                        SettingsDestination.HOMES -> strings["settings.cat_homes"]
                        SettingsDestination.AUTO_RESET -> strings["settings.cat_reset"]
                        SettingsDestination.APPEARANCE -> strings["settings.cat_appearance"]
                        SettingsDestination.BACKUP -> strings["settings.cat_backup"]
                        SettingsDestination.UPDATES_HELP -> strings["settings.cat_updates_help"]
                    },
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier
                        .weight(1f)
                        .padding(start = if (currentDestination == SettingsDestination.OVERVIEW) 4.dp else 0.dp)
                )

                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = Icons.Rounded.Close,
                        contentDescription = strings["settings.close_cd"]
                    )
                }
            }

            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))

            AnimatedContent(
                targetState = currentDestination,
                transitionSpec = {
                    val forward = targetState != SettingsDestination.OVERVIEW
                    val enter = slideInHorizontally(
                        animationSpec = tween(180),
                        initialOffsetX = { fullWidth -> if (forward) fullWidth / 5 else -fullWidth / 5 }
                    ) + fadeIn(animationSpec = tween(160))
                    val exit = slideOutHorizontally(
                        animationSpec = tween(150),
                        targetOffsetX = { fullWidth -> if (forward) -fullWidth / 6 else fullWidth / 6 }
                    ) + fadeOut(animationSpec = tween(130))
                    enter togetherWith exit
                },
                label = "settings_submenu_transition"
            ) { destination ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(top = 12.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    when (destination) {
                        SettingsDestination.OVERVIEW -> {
                            SettingsOverviewContent(
                                homes = homes,
                                allItems = allItems,
                                settings = settings,
                                updateStatus = updateStatus,
                                availableLanguages = availableLanguages,
                                systemLanguageName = systemLanguageName,
                                strings = strings,
                                onNavigate = { target -> currentDestination = target }
                            )
                        }

                        SettingsDestination.HOMES -> {
                            HomesAndWifiSubmenu(
                                homes = homes,
                                editingHome = editingHome,
                                ssidInput = ssidInput,
                                onSsidInputChange = { ssidInput = it },
                                showNewHomeForm = showNewHomeForm,
                                onToggleNewHomeForm = { showNewHomeForm = it },
                                newHomeName = newHomeName,
                                onNewHomeNameChange = { newHomeName = it },
                                newHomeWifi = newHomeWifi,
                                onNewHomeWifiChange = { newHomeWifi = it },
                                addStarterItems = addStarterItems,
                                onAddStarterItemsChange = { addStarterItems = it },
                                detectedHint = detectedHint,
                                strings = strings,
                                onSelectHomeForEdit = { homeId ->
                                    selectedHomeIdForEdit = homeId
                                    onSelectHome(homeId)
                                },
                                onRequestRenameHome = { home -> renameHomeTarget = home },
                                onDeleteHome = onDeleteHome,
                                onRemoveWifiSsid = { ssid ->
                                    onRemoveWifiSsidFromHome(editingHome.id, ssid)
                                },
                                onRequestCurrentSsid = ::requestCurrentSsid,
                                onSaveWifiSsid = {
                                    if (ssidInput.isNotBlank()) {
                                        onAddWifiSsidToHome(editingHome.id, ssidInput)
                                        ssidInput = ""
                                    }
                                },
                                onCreateHome = {
                                    if (newHomeName.isNotBlank()) {
                                        onAddHome(
                                            newHomeName,
                                            newHomeWifi.takeIf { it.isNotBlank() },
                                            addStarterItems
                                        )
                                        newHomeName = ""
                                        newHomeWifi = ""
                                        showNewHomeForm = false
                                    }
                                }
                            )
                        }

                        SettingsDestination.AUTO_RESET -> {
                            AutoResetSubmenu(
                                settings = settings,
                                customTimeInput = customTimeInput,
                                onCustomTimeInputChange = { customTimeInput = it },
                                hasFineLocation = hasFineLocation,
                                hasBackgroundLocation = hasBackgroundLocation,
                                strings = strings,
                                onToggleHomeWifiReset = onToggleHomeWifiReset,
                                onSelectMinAwayMinutes = onSelectMinAwayMinutes,
                                onRequestBackgroundLocation = {
                                    backgroundPermissionLauncher.launch(
                                        Manifest.permission.ACCESS_BACKGROUND_LOCATION
                                    )
                                },
                                onUpdateDailyTimeReset = onUpdateDailyTimeReset
                            )
                        }

                        SettingsDestination.APPEARANCE -> {
                            AppearanceAndLanguageSubmenu(
                                settings = settings,
                                availableLanguages = availableLanguages,
                                systemLanguageName = systemLanguageName,
                                strings = strings,
                                onSelectThemeMode = onSelectThemeMode,
                                onSelectLanguage = onSelectLanguage
                            )
                        }

                        SettingsDestination.BACKUP -> {
                            BackupAndExportSubmenu(
                                homes = homes,
                                allItems = allItems,
                                strings = strings,
                                onShareBackup = onShareBackup,
                                onSaveBackupFile = {
                                    createBackupDocumentLauncher.launch(
                                        BackupFileManager.defaultBackupFileName()
                                    )
                                },
                                onChooseImportFile = {
                                    openBackupDocumentLauncher.launch(
                                        arrayOf(
                                            "application/json",
                                            "text/plain",
                                            "application/octet-stream",
                                            "*/*"
                                        )
                                    )
                                }
                            )
                        }

                        SettingsDestination.UPDATES_HELP -> {
                            UpdatesAndHelpSubmenu(
                                settings = settings,
                                updateStatus = updateStatus,
                                showGuideExpanded = showGuideExpanded,
                                onToggleGuideExpanded = { showGuideExpanded = !showGuideExpanded },
                                strings = strings,
                                onToggleAutoUpdateCheck = onToggleAutoUpdateCheck,
                                onCheckForUpdates = onCheckForUpdates,
                                onDownloadUpdate = onDownloadUpdate,
                                onCancelUpdateDownload = onCancelUpdateDownload,
                                onInstallUpdate = onInstallUpdate,
                                onRestartTutorial = onRestartTutorial,
                                onOpenUrl = { url ->
                                    if (AppUpdateManager.isAllowedGitHubUrl(url)) {
                                        context.startActivity(
                                            Intent(Intent.ACTION_VIEW, Uri.parse(url))
                                        )
                                    }
                                }
                            )
                        }
                    }
                }
            }
        }
    }

    renameHomeTarget?.let { target ->
        RenameHomeDialog(
            currentName = target.name,
            onDismiss = { renameHomeTarget = null },
            onConfirm = { newName ->
                onRenameHome(target.id, newName)
                renameHomeTarget = null
            }
        )
    }

    pendingBackupImport?.let { backup ->
        BackupImportPreviewDialog(
            backup = backup,
            strings = strings,
            onDismiss = onDismissPendingBackupImport,
            onConfirm = { mode, applySettings ->
                onConfirmBackupImport(mode, applySettings)
            }
        )
    }
}

@Composable
private fun SettingsOverviewContent(
    homes: List<HomeProfile>,
    allItems: List<CheckItem>,
    settings: AppSettingsState,
    updateStatus: AppUpdateStatus,
    availableLanguages: List<LanguageOption>,
    systemLanguageName: String,
    strings: AppStrings,
    onNavigate: (SettingsDestination) -> Unit
) {
    val totalWifis = homes.sumOf { it.wifiSsids.size }
    val totalNfcTags = allItems.count { !it.nfcTagUid.isNullOrBlank() }
    val backupSummary = strings.format(
        "settings.cat_backup_summary",
        "homes" to homes.size,
        "items" to allItems.size,
        "tags" to totalNfcTags
    )
    val homePart = if (homes.size == 1) {
        strings["settings.summary_home_one"]
    } else {
        strings.format("settings.summary_home_many", "count" to homes.size)
    }
    val wifiPart = when (totalWifis) {
        0 -> strings["settings.summary_wifi_none"]
        1 -> strings["settings.summary_wifi_one"]
        else -> strings.format("settings.summary_wifi_many", "count" to totalWifis)
    }
    val homesSummary = "$homePart · $wifiPart"

    val resetParts = buildList {
        if (settings.homeWifiResetEnabled) {
            val graceLabel = formatGraceLabel(settings.minAwayMinutesForReset, strings)
            add(strings.format("settings.summary_reset_wifi", "grace" to graceLabel))
        }
        if (settings.dailyTimeResetEnabled) {
            add(strings.format("settings.summary_reset_daily", "time" to settings.dailyResetTime))
        }
    }
    val resetSummary = if (resetParts.isEmpty()) {
        strings["settings.summary_reset_off"]
    } else {
        resetParts.joinToString(" · ")
    }

    val themeLabel = when (settings.themeMode) {
        AppThemeMode.SYSTEM -> strings["settings.theme_system"]
        AppThemeMode.LIGHT -> strings["settings.theme_light"]
        AppThemeMode.DARK -> strings["settings.theme_dark"]
    }
    val languageLabel = if (settings.languageCode == LANGUAGE_SYSTEM) {
        strings.format("settings.language_system", "language" to systemLanguageName)
    } else {
        availableLanguages.firstOrNull { it.code == settings.languageCode }?.nativeName
            ?: systemLanguageName
    }
    val appearanceSummary = "$themeLabel · $languageLabel"

    val (updatesSummary, highlightUpdates) = when (updateStatus) {
        is AppUpdateStatus.UpdateAvailable -> strings.format(
            "settings.summary_updates_available",
            "version" to updateStatus.release.versionName
        ) to true

        is AppUpdateStatus.Downloading -> strings.format(
            "settings.summary_updates_downloading",
            "version" to updateStatus.release.versionName
        ) to true

        is AppUpdateStatus.ReadyToInstall -> strings.format(
            "settings.summary_updates_ready",
            "version" to updateStatus.release.versionName
        ) to true

        else -> strings.format(
            "settings.summary_updates_current",
            "version" to BuildConfig.VERSION_NAME
        ) to false
    }

    Column(modifier = Modifier.fillMaxWidth()) {
        SettingsCategoryRow(
            icon = Icons.Rounded.Home,
            title = strings["settings.cat_homes"],
            subtitle = homesSummary,
            onClick = { onNavigate(SettingsDestination.HOMES) }
        )
        HorizontalDivider(
            modifier = Modifier.padding(start = 56.dp),
            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
        )
        SettingsCategoryRow(
            icon = Icons.Rounded.Schedule,
            title = strings["settings.cat_reset"],
            subtitle = resetSummary,
            onClick = { onNavigate(SettingsDestination.AUTO_RESET) }
        )
        HorizontalDivider(
            modifier = Modifier.padding(start = 56.dp),
            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
        )
        SettingsCategoryRow(
            icon = Icons.Rounded.Palette,
            title = strings["settings.cat_appearance"],
            subtitle = appearanceSummary,
            onClick = { onNavigate(SettingsDestination.APPEARANCE) }
        )
        HorizontalDivider(
            modifier = Modifier.padding(start = 56.dp),
            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
        )
        SettingsCategoryRow(
            icon = Icons.Rounded.Backup,
            title = strings["settings.cat_backup"],
            subtitle = backupSummary,
            onClick = { onNavigate(SettingsDestination.BACKUP) }
        )
        HorizontalDivider(
            modifier = Modifier.padding(start = 56.dp),
            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
        )
        SettingsCategoryRow(
            icon = Icons.Rounded.HelpOutline,
            title = strings["settings.cat_updates_help"],
            subtitle = updatesSummary,
            highlightSubtitle = highlightUpdates,
            onClick = { onNavigate(SettingsDestination.UPDATES_HELP) }
        )
    }

    Text(
        text = strings.format(
            "settings.version_footer",
            "version" to BuildConfig.VERSION_NAME
        ),
        style = MaterialTheme.typography.labelSmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(horizontal = 4.dp)
    )
}

@Composable
private fun SettingsCategoryRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    highlightSubtitle: Boolean = false,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 64.dp)
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 4.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = if (highlightSubtitle) {
                    MaterialTheme.colorScheme.primary
                } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                },
                modifier = Modifier.size(20.dp)
            )
        }

        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = if (highlightSubtitle) {
                    MaterialTheme.colorScheme.primary
                } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                },
                fontWeight = if (highlightSubtitle) FontWeight.Medium else FontWeight.Normal,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        Icon(
            imageVector = Icons.Rounded.ChevronRight,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(20.dp)
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun HomesAndWifiSubmenu(
    homes: List<HomeProfile>,
    editingHome: HomeProfile,
    ssidInput: String,
    onSsidInputChange: (String) -> Unit,
    showNewHomeForm: Boolean,
    onToggleNewHomeForm: (Boolean) -> Unit,
    newHomeName: String,
    onNewHomeNameChange: (String) -> Unit,
    newHomeWifi: String,
    onNewHomeWifiChange: (String) -> Unit,
    addStarterItems: Boolean,
    onAddStarterItemsChange: (Boolean) -> Unit,
    detectedHint: String?,
    strings: AppStrings,
    onSelectHomeForEdit: (String) -> Unit,
    onRequestRenameHome: (HomeProfile) -> Unit,
    onDeleteHome: (String) -> Unit,
    onRemoveWifiSsid: (String) -> Unit,
    onRequestCurrentSsid: (String) -> Unit,
    onSaveWifiSsid: () -> Unit,
    onCreateHome: () -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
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
                    onClick = { onSelectHomeForEdit(home.id) },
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

        // Selected home Wi-Fi manager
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
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { onRequestRenameHome(editingHome) }) {
                            Icon(
                                imageVector = Icons.Rounded.Edit,
                                contentDescription = strings["settings.rename_home_cd"],
                                tint = MaterialTheme.colorScheme.onSurfaceVariant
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
                }

                if (editingHome.wifiSsids.isNotEmpty()) {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        editingHome.wifiSsids.forEach { ssid ->
                            InputChip(
                                selected = false,
                                onClick = { onRemoveWifiSsid(ssid) },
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
                    onValueChange = onSsidInputChange,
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
                        onClick = { onRequestCurrentSsid("existing") },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Rounded.MyLocation, contentDescription = null)
                        Text(" ${strings["settings.wifi_current_btn"]}")
                    }

                    Button(
                        onClick = onSaveWifiSsid,
                        enabled = ssidInput.isNotBlank(),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text(strings["settings.wifi_save_btn"])
                    }
                }
            }
        }

        if (detectedHint != null) {
            Text(
                text = detectedHint,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.primary
            )
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // Collapsible "Add new home" trigger & form
        if (!showNewHomeForm) {
            OutlinedButton(
                onClick = { onToggleNewHomeForm(true) },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Text("  ${strings["settings.show_new_home_btn"]}")
            }
        }

        AnimatedVisibility(visible = showNewHomeForm) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f)
                )
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = strings["settings.new_home_title"],
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.SemiBold
                        )
                        TextButton(onClick = { onToggleNewHomeForm(false) }) {
                            Text(strings["dialog.cancel"])
                        }
                    }

                    OutlinedTextField(
                        value = newHomeName,
                        onValueChange = onNewHomeNameChange,
                        singleLine = true,
                        label = { Text(strings["settings.new_home_name_label"]) },
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = newHomeWifi,
                        onValueChange = onNewHomeWifiChange,
                        singleLine = true,
                        label = { Text(strings["settings.new_home_wifi_label"]) },
                        placeholder = { Text(strings["settings.new_home_wifi_placeholder"]) },
                        trailingIcon = {
                            IconButton(onClick = { onRequestCurrentSsid("newHome") }) {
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
                            onCheckedChange = onAddStarterItemsChange
                        )
                        Text(
                            text = strings["settings.add_starter_items"],
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                    Button(
                        onClick = onCreateHome,
                        enabled = newHomeName.isNotBlank(),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Text("  ${strings["settings.add_home_btn"]}")
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AutoResetSubmenu(
    settings: AppSettingsState,
    customTimeInput: String,
    onCustomTimeInputChange: (String) -> Unit,
    hasFineLocation: Boolean,
    hasBackgroundLocation: Boolean,
    strings: AppStrings,
    onToggleHomeWifiReset: (Boolean) -> Unit,
    onSelectMinAwayMinutes: (Int) -> Unit,
    onRequestBackgroundLocation: () -> Unit,
    onUpdateDailyTimeReset: (Boolean, String?) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        // Wi-Fi Return Reset + Grace Period
        SettingToggleRow(
            title = strings["settings.wifi_reset_title"],
            description = strings["settings.wifi_reset_desc"],
            checked = settings.homeWifiResetEnabled,
            onCheckedChange = onToggleHomeWifiReset
        )

        AnimatedVisibility(visible = settings.homeWifiResetEnabled) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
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
                        FilterChip(
                            selected = settings.minAwayMinutesForReset == minutes,
                            onClick = { onSelectMinAwayMinutes(minutes) },
                            label = { Text(formatGraceLabel(minutes, strings)) }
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
            OutlinedButton(
                onClick = onRequestBackgroundLocation,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(strings["settings.bg_location_btn"])
            }
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // Daily Fixed-Time Reset
        SettingToggleRow(
            title = strings["settings.daily_reset_title"],
            description = strings["settings.daily_reset_desc"],
            checked = settings.dailyTimeResetEnabled,
            onCheckedChange = { enabled -> onUpdateDailyTimeReset(enabled, null) }
        )

        AnimatedVisibility(visible = settings.dailyTimeResetEnabled) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    DAILY_TIME_PRESETS.forEach { preset ->
                        FilterChip(
                            selected = settings.dailyResetTime == preset,
                            onClick = {
                                onCustomTimeInputChange(preset)
                                onUpdateDailyTimeReset(true, preset)
                            },
                            label = {
                                Text(strings.format("settings.daily_time_chip", "time" to preset))
                            }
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
                        onValueChange = onCustomTimeInputChange,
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
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AppearanceAndLanguageSubmenu(
    settings: AppSettingsState,
    availableLanguages: List<LanguageOption>,
    systemLanguageName: String,
    strings: AppStrings,
    onSelectThemeMode: (AppThemeMode) -> Unit,
    onSelectLanguage: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        // Appearance / Theme
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                text = strings["settings.theme_title"],
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = strings["settings.theme_desc"],
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(2.dp))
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

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // Language
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                text = strings["settings.language_title"],
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = strings["settings.language_desc"],
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(2.dp))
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
    }
}

@Composable
private fun UpdatesAndHelpSubmenu(
    settings: AppSettingsState,
    updateStatus: AppUpdateStatus,
    showGuideExpanded: Boolean,
    onToggleGuideExpanded: () -> Unit,
    strings: AppStrings,
    onToggleAutoUpdateCheck: (Boolean) -> Unit,
    onCheckForUpdates: () -> Unit,
    onDownloadUpdate: (ReleaseUpdateInfo) -> Unit,
    onCancelUpdateDownload: () -> Unit,
    onInstallUpdate: () -> Unit,
    onRestartTutorial: () -> Unit,
    onOpenUrl: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        // 1. App Updates (GitHub Releases)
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
                                    onClick = { onOpenUrl(updateStatus.release.htmlUrl) }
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

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // 2. Collapsible Quick Guide + Tutorial Replay
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .clickable(onClick = onToggleGuideExpanded)
                    .padding(vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = strings["settings.guide_title"],
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = strings["settings.guide_subtitle"],
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Icon(
                    imageVector = if (showGuideExpanded) {
                        Icons.Rounded.ExpandLess
                    } else {
                        Icons.Rounded.ExpandMore
                    },
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            AnimatedVisibility(visible = showGuideExpanded) {
                Text(
                    text = strings["settings.guide_bullets"],
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(bottom = 4.dp)
                )
            }

            OutlinedButton(
                onClick = onRestartTutorial,
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Rounded.PlayArrow, contentDescription = null)
                Text("  ${strings["settings.replay_tutorial_btn"]}")
            }
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // 3. GitHub Repository & Version
        OutlinedButton(
            onClick = { onOpenUrl(GITHUB_REPO_URL) },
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
    }
}

private fun formatGraceLabel(minutes: Int, strings: AppStrings): String {
    return when (minutes) {
        0 -> strings["settings.grace_immediate"]
        60 -> strings["settings.grace_hour"]
        else -> strings.format("settings.grace_minutes", "minutes" to minutes)
    }
}

@Composable
private fun BackupAndExportSubmenu(
    homes: List<HomeProfile>,
    allItems: List<CheckItem>,
    strings: AppStrings,
    onShareBackup: () -> Unit,
    onSaveBackupFile: () -> Unit,
    onChooseImportFile: () -> Unit
) {
    val totalWifis = homes.sumOf { it.wifiSsids.size }
    val totalNfcTags = allItems.count { !it.nfcTagUid.isNullOrBlank() }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Current data inventory (unboxed, clean typography)
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = strings["backup.inventory_title"],
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.primary
            )
            Text(
                text = strings.format(
                    "backup.inventory_counts",
                    "homes" to homes.size,
                    "items" to allItems.size,
                    "tags" to totalNfcTags,
                    "wifis" to totalWifis
                ),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface
            )
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // Export section (old device)
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(
                text = strings["backup.export_title"],
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = strings["backup.export_desc"],
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Button(
                onClick = onShareBackup,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
            ) {
                Icon(Icons.Rounded.Share, contentDescription = null)
                Text("  ${strings["backup.share_btn"]}")
            }

            OutlinedButton(
                onClick = onSaveBackupFile,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
            ) {
                Icon(Icons.Rounded.SaveAlt, contentDescription = null)
                Text("  ${strings["backup.save_file_btn"]}")
            }
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // Import section (new device)
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(
                text = strings["backup.import_title"],
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = strings["backup.import_desc"],
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            OutlinedButton(
                onClick = onChooseImportFile,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
            ) {
                Icon(Icons.Rounded.UploadFile, contentDescription = null)
                Text("  ${strings["backup.import_btn"]}")
            }
        }
    }
}

@Composable
private fun BackupImportPreviewDialog(
    backup: LeavingCheckBackup,
    strings: AppStrings,
    onDismiss: () -> Unit,
    onConfirm: (mode: BackupImportMode, applySettingsOnMerge: Boolean) -> Unit
) {
    var selectedMode by remember(backup) { mutableStateOf(BackupImportMode.REPLACE) }
    var applySettingsOnMerge by remember(backup) { mutableStateOf(false) }

    val summary = backup.summary
    val formattedDate = remember(summary.exportedAt) {
        DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT, Locale.getDefault())
            .format(Date(summary.exportedAt))
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = strings["backup.preview_title"],
                fontWeight = FontWeight.SemiBold
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = strings.format(
                            "backup.preview_meta",
                            "date" to formattedDate,
                            "version" to summary.appVersion
                        ),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = strings.format(
                            "backup.inventory_counts",
                            "homes" to summary.homeCount,
                            "items" to summary.itemCount,
                            "tags" to summary.nfcTagCount,
                            "wifis" to summary.wifiCount
                        ),
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Medium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

                BackupModeOptionRow(
                    title = strings["backup.mode_replace_title"],
                    description = strings["backup.mode_replace_desc"],
                    selected = selectedMode == BackupImportMode.REPLACE,
                    onClick = { selectedMode = BackupImportMode.REPLACE }
                )

                BackupModeOptionRow(
                    title = strings["backup.mode_merge_title"],
                    description = strings["backup.mode_merge_desc"],
                    selected = selectedMode == BackupImportMode.MERGE,
                    onClick = { selectedMode = BackupImportMode.MERGE }
                )

                AnimatedVisibility(visible = selectedMode == BackupImportMode.MERGE) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .clickable { applySettingsOnMerge = !applySettingsOnMerge }
                            .padding(vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Checkbox(
                            checked = applySettingsOnMerge,
                            onCheckedChange = { applySettingsOnMerge = it }
                        )
                        Text(
                            text = strings["backup.merge_apply_settings"],
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(strings["dialog.cancel"])
            }
        },
        confirmButton = {
            Button(onClick = { onConfirm(selectedMode, applySettingsOnMerge) }) {
                Text(
                    text = if (selectedMode == BackupImportMode.REPLACE) {
                        strings["backup.confirm_replace_btn"]
                    } else {
                        strings["backup.confirm_merge_btn"]
                    }
                )
            }
        }
    )
}

@Composable
private fun BackupModeOptionRow(
    title: String,
    description: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(
                if (selected) {
                    MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f)
                } else {
                    MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f)
                }
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 10.dp),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        RadioButton(
            selected = selected,
            onClick = null,
            modifier = Modifier.padding(top = 2.dp)
        )
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = description,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun BackupAndExportSubmenu(
    homes: List<HomeProfile>,
    allItems: List<CheckItem>,
    strings: AppStrings,
    onShareBackup: () -> Unit,
    onSaveBackupFile: () -> Unit,
    onChooseImportFile: () -> Unit
) {
    val totalWifis = homes.sumOf { it.wifiSsids.size }
    val totalNfcTags = allItems.count { !it.nfcTagUid.isNullOrBlank() }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Current data inventory (unboxed, clean typography)
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = strings["backup.inventory_title"],
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.primary
            )
            Text(
                text = strings.format(
                    "backup.inventory_counts",
                    "homes" to homes.size,
                    "items" to allItems.size,
                    "tags" to totalNfcTags,
                    "wifis" to totalWifis
                ),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface
            )
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // Export section (old device)
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(
                text = strings["backup.export_title"],
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = strings["backup.export_desc"],
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Button(
                onClick = onShareBackup,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
            ) {
                Icon(Icons.Rounded.Share, contentDescription = null)
                Text("  ${strings["backup.share_btn"]}")
            }

            OutlinedButton(
                onClick = onSaveBackupFile,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
            ) {
                Icon(Icons.Rounded.SaveAlt, contentDescription = null)
                Text("  ${strings["backup.save_file_btn"]}")
            }
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // Import section (new device)
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(
                text = strings["backup.import_title"],
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = strings["backup.import_desc"],
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            OutlinedButton(
                onClick = onChooseImportFile,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
            ) {
                Icon(Icons.Rounded.UploadFile, contentDescription = null)
                Text("  ${strings["backup.import_btn"]}")
            }
        }
    }
}

@Composable
private fun BackupImportPreviewDialog(
    backup: LeavingCheckBackup,
    strings: AppStrings,
    onDismiss: () -> Unit,
    onConfirm: (mode: BackupImportMode, applySettingsOnMerge: Boolean) -> Unit
) {
    var selectedMode by remember(backup) { mutableStateOf(BackupImportMode.REPLACE) }
    var applySettingsOnMerge by remember(backup) { mutableStateOf(false) }

    val summary = backup.summary
    val formattedDate = remember(summary.exportedAt) {
        DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT, Locale.getDefault())
            .format(Date(summary.exportedAt))
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = strings["backup.preview_title"],
                fontWeight = FontWeight.SemiBold
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = strings.format(
                            "backup.preview_meta",
                            "date" to formattedDate,
                            "version" to summary.appVersion
                        ),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = strings.format(
                            "backup.inventory_counts",
                            "homes" to summary.homeCount,
                            "items" to summary.itemCount,
                            "tags" to summary.nfcTagCount,
                            "wifis" to summary.wifiCount
                        ),
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Medium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

                BackupModeOptionRow(
                    title = strings["backup.mode_replace_title"],
                    description = strings["backup.mode_replace_desc"],
                    selected = selectedMode == BackupImportMode.REPLACE,
                    onClick = { selectedMode = BackupImportMode.REPLACE }
                )

                BackupModeOptionRow(
                    title = strings["backup.mode_merge_title"],
                    description = strings["backup.mode_merge_desc"],
                    selected = selectedMode == BackupImportMode.MERGE,
                    onClick = { selectedMode = BackupImportMode.MERGE }
                )

                AnimatedVisibility(visible = selectedMode == BackupImportMode.MERGE) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .clickable { applySettingsOnMerge = !applySettingsOnMerge }
                            .padding(vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Checkbox(
                            checked = applySettingsOnMerge,
                            onCheckedChange = { applySettingsOnMerge = it }
                        )
                        Text(
                            text = strings["backup.merge_apply_settings"],
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(strings["dialog.cancel"])
            }
        },
        confirmButton = {
            Button(onClick = { onConfirm(selectedMode, applySettingsOnMerge) }) {
                Text(
                    text = if (selectedMode == BackupImportMode.REPLACE) {
                        strings["backup.confirm_replace_btn"]
                    } else {
                        strings["backup.confirm_merge_btn"]
                    }
                )
            }
        }
    )
}

@Composable
private fun BackupModeOptionRow(
    title: String,
    description: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(
                if (selected) {
                    MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f)
                } else {
                    MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f)
                }
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 10.dp),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        RadioButton(
            selected = selected,
            onClick = null,
            modifier = Modifier.padding(top = 2.dp)
        )
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = description,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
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
