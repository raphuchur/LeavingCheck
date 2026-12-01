package com.leavingcheck.app.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.InstallMobile
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.update.AppUpdateStatus
import com.leavingcheck.app.update.ReleaseUpdateInfo

@Composable
fun UpdateBannerCard(
    updateStatus: AppUpdateStatus,
    onDownloadClick: (ReleaseUpdateInfo) -> Unit,
    onCancelDownload: () -> Unit,
    onInstallClick: () -> Unit,
    onDismissBanner: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val strings = LocalAppStrings.current
    val release = when (updateStatus) {
        is AppUpdateStatus.UpdateAvailable -> updateStatus.release
        is AppUpdateStatus.Downloading -> updateStatus.release
        is AppUpdateStatus.ReadyToInstall -> updateStatus.release
        else -> return
    }

    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.65f)
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = when (updateStatus) {
                        is AppUpdateStatus.ReadyToInstall -> Icons.Rounded.InstallMobile
                        is AppUpdateStatus.Downloading -> Icons.Rounded.Download
                        else -> Icons.Rounded.SystemUpdate
                    },
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                    modifier = Modifier.size(22.dp)
                )

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = when (updateStatus) {
                            is AppUpdateStatus.Downloading -> strings.format(
                                "update.banner_downloading_title",
                                "version" to release.versionName
                            )
                            is AppUpdateStatus.ReadyToInstall -> strings.format(
                                "update.banner_ready_title",
                                "version" to release.versionName
                            )
                            else -> strings.format(
                                "update.banner_available_title",
                                "version" to release.versionName
                            )
                        },
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )

                    val subtitle = when (updateStatus) {
                        is AppUpdateStatus.Downloading -> {
                            val pctText = updateStatus.progressPercent?.let { "$it %" }
                                ?: strings["settings.updates_downloading_fallback"]
                            val sizeText = if (updateStatus.totalBytes > 0L) {
                                "${strings.formatBytesMb(updateStatus.downloadedBytes)} / ${strings.formatBytesMb(updateStatus.totalBytes)}"
                            } else {
                                strings.formatBytesMb(updateStatus.downloadedBytes)
                            }
                            "$pctText · $sizeText"
                        }

                        is AppUpdateStatus.ReadyToInstall -> {
                            if (updateStatus.needsInstallPermission) {
                                strings["update.banner_needs_permission"]
                            } else {
                                strings["update.banner_ready_desc"]
                            }
                        }

                        else -> {
                            val sizeSuffix = if (release.apkSizeBytes > 0L) {
                                " (${strings.formatBytesMb(release.apkSizeBytes)})"
                            } else {
                                ""
                            }
                            "${release.releaseNotes}$sizeSuffix"
                        }
                    }

                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.85f),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (updateStatus !is AppUpdateStatus.Downloading) {
                    IconButton(
                        onClick = { onDismissBanner(release.versionName) },
                        modifier = Modifier.size(36.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = strings["update.banner_dismiss_cd"],
                            tint = MaterialTheme.colorScheme.onPrimaryContainer,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }

            if (updateStatus is AppUpdateStatus.Downloading) {
                val progress = updateStatus.progressPercent
                if (progress != null) {
                    LinearProgressIndicator(
                        progress = { (progress / 100f).coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End
            ) {
                when (updateStatus) {
                    is AppUpdateStatus.UpdateAvailable -> {
                        Button(onClick = { onDownloadClick(release) }) {
                            Icon(
                                imageVector = Icons.Rounded.Download,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Text("  ${strings["update.banner_download_install"]}")
                        }
                    }

                    is AppUpdateStatus.Downloading -> {
                        OutlinedButton(onClick = onCancelDownload) {
                            Text(strings["dialog.cancel"])
                        }
                    }

                    is AppUpdateStatus.ReadyToInstall -> {
                        Button(onClick = onInstallClick) {
                            Icon(
                                imageVector = Icons.Rounded.InstallMobile,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                if (updateStatus.needsInstallPermission) {
                                    "  ${strings["update.banner_open_permission"]}"
                                } else {
                                    "  ${strings["update.banner_install_now"]}"
                                }
                            )
                        }
                    }

                    else -> Unit
                }
            }
        }
    }
}
