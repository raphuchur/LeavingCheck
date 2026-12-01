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
import com.leavingcheck.app.ui.components.AddOrRenameItemDialog
import com.leavingcheck.app.ui.components.CheckItemRow
import com.leavingcheck.app.ui.components.HomeSelectorBar
import com.leavingcheck.app.ui.components.NewNfcTagNameDialog
import com.leavingcheck.app.ui.components.OnboardingTutorialDialog
import com.leavingcheck.app.ui.components.SettingsBottomSheet
import com.leavingcheck.app.ui.components.StatusSummaryCard
import com.leavingcheck.app.ui.components.UpdateBannerCard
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
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    var activeDestination by remember { mutableStateOf(AppDestination.CHECKLIST) }
    var showAddDialog by remember { mutableStateOf(false) }
    var showAddForNfcDialog by remember { mutableStateOf(false) }
    var renameTarget by remember { mutableStateOf<CheckItem?>(null) }
    var showSettingsSheet by remember { mutableStateOf(false) }

    LaunchedEffect(uiState.isLoaded) {
        if (uiState.isLoaded) {
            viewModel.onMaybeCheckUpdatesOnStartup()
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
                snackbarHostState.showSnackbar("Android-Installer konnte nicht gestartet werden")
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = if (activeDestination == AppDestination.CHECKLIST) {
                            "LeavingCheck"
                        } else {
                            "NFC-Tags beschreiben"
                        },
                        fontWeight = FontWeight.SemiBold
                    )
                },
                actions = {
                    if (activeDestination == AppDestination.CHECKLIST) {
                        IconButton(onClick = viewModel::onManualReset) {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = "Aktuelles Zuhause zurücksetzen"
                            )
                        }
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
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = activeDestination == AppDestination.CHECKLIST,
                    onClick = {
                        activeDestination = AppDestination.CHECKLIST
                        viewModel.onCancelNfcWrite()
                    },
                    icon = {
                        Icon(
                            imageVector = Icons.Rounded.Checklist,
                            contentDescription = "Checkliste"
                        )
                    },
                    label = { Text("Checkliste") }
                )
                NavigationBarItem(
                    selected = activeDestination == AppDestination.NFC_WRITER,
                    onClick = { activeDestination = AppDestination.NFC_WRITER },
                    icon = {
                        Icon(
                            imageVector = Icons.Rounded.Nfc,
                            contentDescription = "NFC-Tags"
                        )
                    },
                    label = { Text("NFC-Tags") }
                )
            }
        },
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        floatingActionButton = {
            if (activeDestination == AppDestination.CHECKLIST) {
                FloatingActionButton(onClick = { showAddDialog = true }) {
                    Icon(
                        imageVector = Icons.Rounded.Add,
                        contentDescription = "Prüfpunkt hinzufügen"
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
                onManageHomesClick = { showSettingsSheet = true }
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
                        onSelectItemToWrite = viewModel::onStartNfcWrite,
                        onRequestCreateItemToWrite = { showAddForNfcDialog = true },
                        onCancelWrite = viewModel::onCancelNfcWrite
                    )
                }
            }
        }
    }

    if (showAddDialog) {
        AddOrRenameItemDialog(
            title = "Neuer Punkt (${uiState.activeHome.name})",
            initialValue = "",
            confirmLabel = "Hinzufügen",
            onDismiss = { showAddDialog = false },
            onConfirm = { newTitle ->
                viewModel.onAddItem(newTitle)
                showAddDialog = false
            }
        )
    }

    if (showAddForNfcDialog) {
        AddOrRenameItemDialog(
            title = "Neuer NFC-Punkt (${uiState.activeHome.name})",
            initialValue = "",
            confirmLabel = "Anlegen & beschreiben",
            onDismiss = { showAddForNfcDialog = false },
            onConfirm = { newTitle ->
                viewModel.onCreateItemAndStartNfcWrite(newTitle)
                showAddForNfcDialog = false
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
            homes = uiState.homes,
            activeHomeId = uiState.activeHome.id,
            settings = uiState.settings,
            updateStatus = uiState.updateStatus,
            onSelectHome = viewModel::onSelectHome,
            onAddHome = viewModel::onAddHome,
            onDeleteHome = viewModel::onDeleteHome,
            onAddWifiSsidToHome = viewModel::onAddWifiSsidToHome,
            onRemoveWifiSsidFromHome = viewModel::onRemoveWifiSsidFromHome,
            onToggleHomeWifiReset = viewModel::onToggleHomeWifiReset,
            onSelectMinAwayMinutes = viewModel::onSelectMinAwayMinutes,
            onUpdateDailyTimeReset = viewModel::onUpdateDailyTimeReset,
            onSelectThemeMode = viewModel::onSelectThemeMode,
            onToggleAutoUpdateCheck = viewModel::onToggleAutoUpdateCheck,
            onCheckForUpdates = viewModel::onCheckForUpdatesManual,
            onDownloadUpdate = viewModel::onStartApkDownload,
            onCancelUpdateDownload = viewModel::onCancelApkDownload,
            onInstallUpdate = viewModel::onLaunchApkInstall,
            onRestartTutorial = {
                showSettingsSheet = false
                viewModel.onOpenTutorial()
            },
            onDismiss = { showSettingsSheet = false }
        )
    }

    if (uiState.shouldShowTutorial) {
        OnboardingTutorialDialog(
            onFinish = viewModel::onCompleteOnboarding
        )
    }
}
