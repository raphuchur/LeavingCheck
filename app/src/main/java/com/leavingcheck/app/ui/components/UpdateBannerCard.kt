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
import com.leavingcheck.app.update.AppUpdateStatus
import com.leavingcheck.app.update.ReleaseUpdateInfo
import java.util.Locale

@Composable
fun UpdateBannerCard(
    updateStatus: AppUpdateStatus,
    onDownloadClick: (ReleaseUpdateInfo) -> Unit,
    onCancelDownload: () -> Unit,
    onInstallClick: () -> Unit,
    onDismissBanner: (String) -> Unit,
    modifier: Modifier = Modifier
) {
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
                            is AppUpdateStatus.Downloading -> "Lade Update v${release.versionName} …"
                            is AppUpdateStatus.ReadyToInstall -> "Update v${release.versionName} bereit"
                            else -> "Update v${release.versionName} verfügbar"
                        },
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )

                    val subtitle = when (updateStatus) {
                        is AppUpdateStatus.Downloading -> {
                            val pctText = updateStatus.progressPercent?.let { "$it %" } ?: "Lädt …"
                            val sizeText = if (updateStatus.totalBytes > 0L) {
                                "${formatBytesMb(updateStatus.downloadedBytes)} / ${formatBytesMb(updateStatus.totalBytes)}"
                            } else {
                                formatBytesMb(updateStatus.downloadedBytes)
                            }
                            "$pctText · $sizeText"
                        }

                        is AppUpdateStatus.ReadyToInstall -> {
                            if (updateStatus.needsInstallPermission) {
                                "Bitte einmalig „Unbekannte Apps installieren“ erlauben, dann installieren."
                            } else {
                                "APK heruntergeladen – nach der Installation wird die Datei automatisch gelöscht."
                            }
                        }

                        else -> {
                            val sizeSuffix = if (release.apkSizeBytes > 0L) {
                                " (${formatBytesMb(release.apkSizeBytes)})"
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
                            contentDescription = "Update-Hinweis ausblenden",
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
                            Text("  Laden & installieren")
                        }
                    }

                    is AppUpdateStatus.Downloading -> {
                        OutlinedButton(onClick = onCancelDownload) {
                            Text("Abbrechen")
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
                                    "  Freigabe öffnen"
                                } else {
                                    "  Jetzt installieren"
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

internal fun formatBytesMb(bytes: Long): String {
    if (bytes <= 0L) return "0 MB"
    val mb = bytes / (1024.0 * 1024.0)
    return String.format(Locale.GERMANY, "%.1f MB", mb)
}
