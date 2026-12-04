package com.leavingcheck.app.ui.components

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.app.ActivityCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.viewmodel.PermissionPromptMode
import com.leavingcheck.app.viewmodel.PermissionStatusSnapshot
import com.leavingcheck.app.wifi.WifiSsidReader

private enum class ManagedPermission {
    LOCATION_WIFI,
    BACKGROUND_LOCATION,
    INSTALL_UPDATES
}

fun readCurrentPermissionStatus(context: Context): PermissionStatusSnapshot {
    val fineLocationGranted = WifiSsidReader.hasLocationPermission(context)
    val backgroundLocationGranted = WifiSsidReader.hasBackgroundLocationPermission(context)
    val installPackagesGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        runCatching { context.packageManager.canRequestPackageInstalls() }.getOrDefault(false)
    } else {
        true
    }
    return PermissionStatusSnapshot(
        fineLocationGranted = fineLocationGranted,
        backgroundLocationGranted = backgroundLocationGranted,
        installPackagesGranted = installPackagesGranted
    )
}

private fun Context.findActivity(): Activity? {
    var current: Context? = this
    while (current is ContextWrapper) {
        if (current is Activity) return current
        current = current.baseContext
    }
    return null
}

private fun openAppDetailsSettings(context: Context) {
    val intent = Intent(
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.parse("package:${context.packageName}")
    ).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    runCatching { context.startActivity(intent) }
}

private fun openUnknownSourcesSettings(context: Context) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val intent = Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:${context.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val opened = runCatching { context.startActivity(intent) }.isSuccess
        if (!opened) {
            openAppDetailsSettings(context)
        }
    } else {
        openAppDetailsSettings(context)
    }
}

@Composable
fun PermissionOnboardingDialog(
    mode: PermissionPromptMode,
    onDismiss: (PermissionStatusSnapshot) -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val strings = LocalAppStrings.current

    var status by remember { mutableStateOf(readCurrentPermissionStatus(context)) }
    var fgRequestedOnce by remember { mutableStateOf(false) }
    var bgRequestedOnce by remember { mutableStateOf(false) }

    val visiblePermissions = remember(mode) {
        when (mode) {
            PermissionPromptMode.INITIAL,
            PermissionPromptMode.MANUAL -> listOf(
                ManagedPermission.LOCATION_WIFI,
                ManagedPermission.BACKGROUND_LOCATION,
                ManagedPermission.INSTALL_UPDATES
            )

            PermissionPromptMode.FOLLOW_UP -> {
                val initial = readCurrentPermissionStatus(context)
                buildList {
                    if (!initial.fineLocationGranted) add(ManagedPermission.LOCATION_WIFI)
                    if (!initial.backgroundLocationGranted) add(ManagedPermission.BACKGROUND_LOCATION)
                    if (!initial.installPackagesGranted) add(ManagedPermission.INSTALL_UPDATES)
                }.ifEmpty {
                    listOf(
                        ManagedPermission.LOCATION_WIFI,
                        ManagedPermission.BACKGROUND_LOCATION,
                        ManagedPermission.INSTALL_UPDATES
                    )
                }
            }
        }
    }

    fun refreshStatus() {
        status = readCurrentPermissionStatus(context)
    }

    DisposableEffect(lifecycleOwner, context) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                refreshStatus()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val backgroundLocationLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) {
        refreshStatus()
    }

    val foregroundLocationLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) {
        refreshStatus()
    }

    fun requestForegroundLocation() {
        val activity = context.findActivity()
        val canAskSystem = !fgRequestedOnce || (
            activity != null && ActivityCompat.shouldShowRequestPermissionRationale(
                activity,
                Manifest.permission.ACCESS_FINE_LOCATION
            )
        )
        if (!canAskSystem) {
            openAppDetailsSettings(context)
            return
        }
        fgRequestedOnce = true
        val perms = buildList {
            add(Manifest.permission.ACCESS_FINE_LOCATION)
            add(Manifest.permission.ACCESS_COARSE_LOCATION)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                add(Manifest.permission.NEARBY_WIFI_DEVICES)
            }
        }.toTypedArray()
        foregroundLocationLauncher.launch(perms)
    }

    fun requestBackgroundLocation() {
        if (!status.fineLocationGranted) {
            requestForegroundLocation()
            return
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            refreshStatus()
            return
        }
        if (bgRequestedOnce) {
            openAppDetailsSettings(context)
            return
        }
        bgRequestedOnce = true
        backgroundLocationLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
    }

    fun requestInstallUpdates() {
        openUnknownSourcesSettings(context)
    }

    fun isGranted(permission: ManagedPermission): Boolean = when (permission) {
        ManagedPermission.LOCATION_WIFI -> status.fineLocationGranted
        ManagedPermission.BACKGROUND_LOCATION -> status.backgroundLocationGranted
        ManagedPermission.INSTALL_UPDATES -> status.installPackagesGranted
    }

    val nextPendingPermission = visiblePermissions.firstOrNull { !isGranted(it) }
    val allVisibleGranted = nextPendingPermission == null

    val dialogTitle = when (mode) {
        PermissionPromptMode.INITIAL -> strings["permissions.initial_title"]
        PermissionPromptMode.FOLLOW_UP -> strings["permissions.followup_title"]
        PermissionPromptMode.MANUAL -> strings["permissions.manual_title"]
    }
    val dialogSubtitle = when (mode) {
        PermissionPromptMode.INITIAL -> strings["permissions.initial_subtitle"]
        PermissionPromptMode.FOLLOW_UP -> strings["permissions.followup_subtitle"]
        PermissionPromptMode.MANUAL -> strings["permissions.manual_subtitle"]
    }

    Dialog(
        onDismissRequest = { onDismiss(status) },
        properties = DialogProperties(
            dismissOnBackPress = true,
            dismissOnClickOutside = false,
            usePlatformDefaultWidth = false
        )
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            shape = RoundedCornerShape(28.dp),
            tonalElevation = 6.dp,
            color = MaterialTheme.colorScheme.surface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 22.dp, vertical = 20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(MaterialTheme.colorScheme.primaryContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.VerifiedUser,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onPrimaryContainer,
                            modifier = Modifier.size(22.dp)
                        )
                    }

                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = dialogTitle,
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }

                Text(
                    text = dialogSubtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))

                // Scrollable Permission Rows (explanations always visible before system prompt)
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 390.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    visiblePermissions.forEachIndexed { index, permission ->
                        if (index > 0) {
                            HorizontalDivider(
                                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)
                            )
                        }
                        when (permission) {
                            ManagedPermission.LOCATION_WIFI -> {
                                PermissionOverviewRow(
                                    icon = Icons.Rounded.Wifi,
                                    title = strings["permissions.location_title"],
                                    description = strings["permissions.location_desc"],
                                    granted = status.fineLocationGranted,
                                    statusLabel = if (status.fineLocationGranted) {
                                        strings["permissions.status_granted"]
                                    } else {
                                        strings["permissions.status_pending"]
                                    },
                                    actionLabel = if (fgRequestedOnce && !status.fineLocationGranted) {
                                        strings["permissions.open_settings_btn"]
                                    } else {
                                        strings["permissions.grant_btn"]
                                    },
                                    onActionClick = ::requestForegroundLocation
                                )
                            }

                            ManagedPermission.BACKGROUND_LOCATION -> {
                                val needsForegroundFirst = !status.fineLocationGranted
                                PermissionOverviewRow(
                                    icon = if (needsForegroundFirst) {
                                        Icons.Rounded.MyLocation
                                    } else {
                                        Icons.Rounded.Schedule
                                    },
                                    title = strings["permissions.bg_location_title"],
                                    description = strings["permissions.bg_location_desc"],
                                    granted = status.backgroundLocationGranted,
                                    statusLabel = when {
                                        status.backgroundLocationGranted ->
                                            strings["permissions.status_granted"]
                                        needsForegroundFirst ->
                                            strings["permissions.bg_location_requires_fg"]
                                        else ->
                                            strings["permissions.status_pending"]
                                    },
                                    actionLabel = if (bgRequestedOnce && !status.backgroundLocationGranted) {
                                        strings["permissions.open_settings_btn"]
                                    } else {
                                        strings["permissions.grant_btn"]
                                    },
                                    onActionClick = ::requestBackgroundLocation
                                )
                            }

                            ManagedPermission.INSTALL_UPDATES -> {
                                PermissionOverviewRow(
                                    icon = Icons.Rounded.SystemUpdate,
                                    title = strings["permissions.updates_title"],
                                    description = strings["permissions.updates_desc"],
                                    granted = status.installPackagesGranted,
                                    statusLabel = if (status.installPackagesGranted) {
                                        strings["permissions.status_granted"]
                                    } else {
                                        strings["permissions.status_pending"]
                                    },
                                    actionLabel = strings["permissions.grant_btn"],
                                    onActionClick = ::requestInstallUpdates
                                )
                            }
                        }
                    }

                    if (allVisibleGranted) {
                        Text(
                            text = strings["permissions.all_granted_note"],
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.Medium,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))

                // Ergonomic bottom action bar
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (!allVisibleGranted) {
                        TextButton(onClick = { onDismiss(status) }) {
                            Text(strings["permissions.later_btn"])
                        }
                    } else {
                        Spacer(modifier = Modifier.size(1.dp))
                    }

                    Button(
                        onClick = {
                            when (nextPendingPermission) {
                                ManagedPermission.LOCATION_WIFI -> requestForegroundLocation()
                                ManagedPermission.BACKGROUND_LOCATION -> requestBackgroundLocation()
                                ManagedPermission.INSTALL_UPDATES -> requestInstallUpdates()
                                null -> onDismiss(status)
                            }
                        }
                    ) {
                        Text(
                            if (allVisibleGranted) {
                                strings["permissions.done_btn"]
                            } else {
                                strings["permissions.grant_next_btn"]
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PermissionOverviewRow(
    icon: ImageVector,
    title: String,
    description: String,
    granted: Boolean,
    statusLabel: String,
    actionLabel: String,
    onActionClick: () -> Unit
) {
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.Top
        ) {
            Box(
                modifier = Modifier
                    .padding(top = 2.dp)
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(
                        if (granted) {
                            MaterialTheme.colorScheme.primaryContainer
                        } else {
                            MaterialTheme.colorScheme.surfaceVariant
                        }
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = if (granted) Icons.Rounded.CheckCircle else icon,
                    contentDescription = null,
                    tint = if (granted) {
                        MaterialTheme.colorScheme.onPrimaryContainer
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    },
                    modifier = Modifier.size(19.dp)
                )
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(4.dp)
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

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 48.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(5.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (granted) {
                    Icon(
                        imageVector = Icons.Rounded.CheckCircle,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(16.dp)
                    )
                }
                Text(
                    text = statusLabel,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = if (granted) FontWeight.SemiBold else FontWeight.Medium,
                    color = if (granted) {
                        MaterialTheme.colorScheme.primary
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    }
                )
            }

            if (!granted) {
                OutlinedButton(
                    onClick = onActionClick,
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                    modifier = Modifier.heightIn(min = 38.dp)
                ) {
                    Text(
                        text = actionLabel,
                        style = MaterialTheme.typography.labelMedium
                    )
                }
            }
        }
    }
}
