package com.leavingcheck.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Checklist
import androidx.compose.material.icons.rounded.Nfc
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.ui.components.AddOrRenameItemDialog
import com.leavingcheck.app.ui.components.CheckItemRow
import com.leavingcheck.app.ui.components.HomeSelectorBar
import com.leavingcheck.app.ui.components.UnknownNfcTagSetupDialog
import com.leavingcheck.app.ui.components.OnboardingTutorialDialog
import com.leavingcheck.app.ui.components.PermissionOnboardingDialog
import com.leavingcheck.app.ui.components.SettingsBottomSheet
import com.leavingcheck.app.ui.components.SettingsDestination
import com.leavingcheck.app.ui.components.StatusSummaryCard
import com.leavingcheck.app.ui.components.TagRewritePromptDialog
import com.leavingcheck.app.ui.components.UpdateBannerCard
import com.leavingcheck.app.ui.components.readCurrentPermissionStatus
import com.leavingcheck.app.viewmodel.LeavingCheckViewModel
import com.leavingcheck.app.viewmodel.UpdateInstallAction
import kotlinx.coroutines.flow.collectLatest

private enum class AppDestination {
    CHECKLIST,
    NFC_WRITER
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainScreen(viewModel: LeavingCheckViewModel) {
    val context = LocalContext.current
    val strings = LocalAppStrings.current
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    var activeDestination by remember { mutableStateOf(AppDestination.CHECKLIST) }
    var showAddDialog by remember { mutableStateOf(false) }
    var showAddForNfcDialog by remember { mutableStateOf(false) }
    var renameTarget by remember { mutableStateOf<CheckItem?>(null) }
    var showSettingsSheet by remember { mutableStateOf(false) }
    var settingsStartDestination by remember { mutableStateOf(SettingsDestination.OVERVIEW) }
    var settingsExpandNewHome by remember { mutableStateOf(false) }

    LaunchedEffect(uiState.isLoaded) {
        if (uiState.isLoaded) {
            viewModel.onMaybeCheckUpdatesOnStartup()
            viewModel.onEvaluateStartupPermissionPrompt(readCurrentPermissionStatus(context))
        }
    }

    LaunchedEffect(viewModel) {
        viewModel.snackbarMessages.collectLatest { message ->
            snackbarHostState.showSnackbar(message)
        }
    }

    LaunchedEffect(viewModel, context) {
        viewModel.installActions.collectLatest { action ->
            val targetIntent = when (action) {
                is UpdateInstallAction.LaunchInstaller -> action.intent
                is UpdateInstallAction.OpenUnknownSourcesSettings -> action.intent
            }
            runCatching { context.startActivity(targetIntent) }.onFailure {
                snackbarHostState.showSnackbar(strings["update.err_installer_launch"])
            }
        }
    }

    LaunchedEffect(viewModel, context) {
        viewModel.shareBackupIntents.collectLatest { shareIntent ->
            runCatching { context.startActivity(shareIntent) }.onFailure {
                snackbarHostState.showSnackbar(strings["backup.err_share_failed"])
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = if (activeDestination == AppDestination.CHECKLIST) {
                            strings["topbar.title_checklist"]
                        } else {
                            strings["topbar.title_nfc_writer"]
                        },
                        fontWeight = FontWeight.SemiBold
                    )
                },
                actions = {
                    if (activeDestination == AppDestination.CHECKLIST) {
                        IconButton(onClick = viewModel::onManualReset) {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = strings["topbar.reset_home_cd"]
                            )
                        }
                    }
                    IconButton(
                        onClick = {
                            settingsStartDestination = SettingsDestination.OVERVIEW
                            settingsExpandNewHome = false
                            showSettingsSheet = true
                        }
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Settings,
                            contentDescription = strings["topbar.settings_cd"]
                        )
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = activeDestination == AppDestination.CHECKLIST,
                    onClick = {
                        activeDestination = AppDestination.CHECKLIST
                        viewModel.onCancelNfcWrite()
                        viewModel.onStopNfcInspectMode()
                    },
                    icon = {
                        Icon(
                            imageVector = Icons.Rounded.Checklist,
                            contentDescription = strings["nav.checklist"]
                        )
                    },
                    label = { Text(strings["nav.checklist"]) }
                )
                NavigationBarItem(
                    selected = activeDestination == AppDestination.NFC_WRITER,
                    onClick = { activeDestination = AppDestination.NFC_WRITER },
                    icon = {
                        Icon(
                            imageVector = Icons.Rounded.Nfc,
                            contentDescription = strings["nav.nfc_tags"]
                        )
                    },
                    label = { Text(strings["nav.nfc_tags"]) }
                )
            }
        },
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        floatingActionButton = {
            if (activeDestination == AppDestination.CHECKLIST) {
                FloatingActionButton(onClick = { showAddDialog = true }) {
                    Icon(
                        imageVector = Icons.Rounded.Add,
                        contentDescription = strings["topbar.add_item_cd"]
                    )
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            HomeSelectorBar(
                homes = uiState.homes,
                activeHomeId = uiState.activeHome.id,
                onSelectHome = viewModel::onSelectHome,
                onManageHomesClick = {
                    settingsStartDestination = SettingsDestination.HOMES
                    settingsExpandNewHome = true
                    showSettingsSheet = true
                }
            )

            when (activeDestination) {
                AppDestination.CHECKLIST -> {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(
                            start = 16.dp,
                            end = 16.dp,
                            top = 4.dp,
                            bottom = 88.dp
                        ),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        item(key = "status_summary_card") {
                            StatusSummaryCard(
                                checkedCount = uiState.checkedCount,
                                totalCount = uiState.totalCount,
                                homeName = uiState.activeHome.name,
                                modifier = Modifier.padding(bottom = 6.dp)
                            )
                        }

                        if (uiState.shouldShowUpdateBanner) {
                            item(key = "update_banner_card") {
                                UpdateBannerCard(
                                    updateStatus = uiState.updateStatus,
                                    onDownloadClick = viewModel::onStartApkDownload,
                                    onCancelDownload = viewModel::onCancelApkDownload,
                                    onInstallClick = viewModel::onLaunchApkInstall,
                                    onDismissBanner = viewModel::onDismissUpdateBanner,
                                    modifier = Modifier.padding(bottom = 4.dp)
                                )
                            }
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

                AppDestination.NFC_WRITER -> {
                    NfcTagWriterScreen(
                        activeHomeName = uiState.activeHome.name,
                        items = uiState.items,
                        writeStatus = uiState.nfcWriteStatus,
                        inspectState = uiState.nfcInspectState,
                        onSelectItemToWrite = viewModel::onStartNfcWrite,
                        onRequestCreateItemToWrite = { showAddForNfcDialog = true },
                        onCancelWrite = viewModel::onCancelNfcWrite,
                        onToggleInspectMode = viewModel::onToggleNfcInspectMode,
                        onClearInspectResult = viewModel::onClearNfcInspectResult
                    )
                }
            }
        }
    }

    if (showAddDialog) {
        AddOrRenameItemDialog(
            title = strings.format("dialog.add_item_title", "home" to uiState.activeHome.name),
            initialValue = "",
            confirmLabel = strings["dialog.add_item_confirm"],
            onDismiss = { showAddDialog = false },
            onConfirm = { newTitle ->
                viewModel.onAddItem(newTitle)
                showAddDialog = false
            }
        )
    }

    if (showAddForNfcDialog) {
        AddOrRenameItemDialog(
            title = strings.format("dialog.add_nfc_item_title", "home" to uiState.activeHome.name),
            initialValue = "",
            confirmLabel = strings["dialog.add_nfc_item_confirm"],
            onDismiss = { showAddForNfcDialog = false },
            onConfirm = { newTitle ->
                viewModel.onCreateItemAndStartNfcWrite(newTitle)
                showAddForNfcDialog = false
            }
        )
    }

    renameTarget?.let { target ->
        AddOrRenameItemDialog(
            title = strings["dialog.rename_item_title"],
            initialValue = target.title,
            confirmLabel = strings["dialog.save"],
            onDismiss = { renameTarget = null },
            onConfirm = { newTitle ->
                viewModel.onRenameItem(target.id, newTitle)
                renameTarget = null
            }
        )
    }

    uiState.pendingUnknownNfcTag?.let { pendingUnknown ->
        UnknownNfcTagSetupDialog(
            pending = pendingUnknown,
            homes = uiState.homes,
            allItems = uiState.allItems,
            writeStatus = uiState.nfcWriteStatus,
            onSelectHome = viewModel::onSelectHomeForUnknownTag,
            onBackToHomeSelect = viewModel::onBackToHomeSelectForUnknownTag,
            onEquipExistingItem = viewModel::onEquipExistingItemWithUnknownTag,
            onCreateNewItem = viewModel::onCreateNewItemWithUnknownTag,
            onConfirmDirectName = viewModel::onConfirmDirectNewNfcItemName,
            onDismiss = viewModel::onDismissUnknownNfcTagDialog
        )
    }

    uiState.pendingTagRewrite?.let { pending ->
        TagRewritePromptDialog(
            pending = pending,
            writeStatus = uiState.nfcWriteStatus,
            onDismissLater = viewModel::onDismissPendingTagRewrite
        )
    }

    if (showSettingsSheet) {
        SettingsBottomSheet(
            homes = uiState.homes,
            allItems = uiState.allItems,
            activeHomeId = uiState.activeHome.id,
            settings = uiState.settings,
            updateStatus = uiState.updateStatus,
            pendingBackupImport = uiState.pendingBackupImport,
            initialDestination = settingsStartDestination,
            initialExpandNewHome = settingsExpandNewHome,
            onSelectHome = viewModel::onSelectHome,
            onAddHome = viewModel::onAddHome,
            onRenameHome = viewModel::onRenameHome,
            onDeleteHome = viewModel::onDeleteHome,
            onAddWifiSsidToHome = viewModel::onAddWifiSsidToHome,
            onRemoveWifiSsidFromHome = viewModel::onRemoveWifiSsidFromHome,
            onToggleHomeWifiReset = viewModel::onToggleHomeWifiReset,
            onSelectMinAwayMinutes = viewModel::onSelectMinAwayMinutes,
            onUpdateDailyTimeReset = viewModel::onUpdateDailyTimeReset,
            onSelectThemeMode = viewModel::onSelectThemeMode,
            availableLanguages = viewModel.availableLanguages,
            systemLanguageName = viewModel.getSystemLanguageDisplayName(),
            onSelectLanguage = viewModel::onSelectLanguage,
            onShareBackup = viewModel::onShareBackup,
            onSaveBackupToUri = viewModel::onSaveBackupToUri,
            onImportBackupUriSelected = viewModel::onImportBackupUriSelected,
            onConfirmBackupImport = viewModel::onConfirmBackupImport,
            onDismissPendingBackupImport = viewModel::onDismissPendingBackupImport,
            onToggleAutoUpdateCheck = viewModel::onToggleAutoUpdateCheck,
            onCheckForUpdates = viewModel::onCheckForUpdatesManual,
            onDownloadUpdate = viewModel::onStartApkDownload,
            onCancelUpdateDownload = viewModel::onCancelApkDownload,
            onInstallUpdate = viewModel::onLaunchApkInstall,
            onRestartTutorial = {
                showSettingsSheet = false
                viewModel.onOpenTutorial()
            },
            onOpenPermissions = {
                showSettingsSheet = false
                viewModel.onOpenPermissionsDialog()
            },
            onDismiss = { showSettingsSheet = false }
        )
    }

    if (uiState.shouldShowTutorial) {
        OnboardingTutorialDialog(
            onFinish = {
                viewModel.onCompleteOnboarding(readCurrentPermissionStatus(context))
            }
        )
    }

    val permissionPromptMode = uiState.activePermissionPromptMode
    if (permissionPromptMode != null && !uiState.shouldShowTutorial) {
        PermissionOnboardingDialog(
            mode = permissionPromptMode,
            onDismiss = viewModel::onDismissPermissionPrompt
        )
    }
}
