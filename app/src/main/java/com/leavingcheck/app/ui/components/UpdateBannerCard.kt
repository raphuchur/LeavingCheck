package com.leavingcheck.app.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.InstallMobile
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.update.AppUpdateStatus
import com.leavingcheck.app.update.ReleaseChangelogLine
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
                                " · ${strings.formatBytesMb(release.apkSizeBytes)}"
                            } else {
                                ""
                            }
                            if (release.changelogLines.isNotEmpty()) {
                                "${release.apkFileName}$sizeSuffix"
                            } else {
                                "${release.releaseNotes}$sizeSuffix"
                            }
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

            if (updateStatus is AppUpdateStatus.UpdateAvailable) {
                ReleaseChangelogSection(
                    release = release,
                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                    initiallyCollapsed = false,
                    previewBulletLimit = 3
                )
            } else if (updateStatus is AppUpdateStatus.ReadyToInstall && release.changelogLines.isNotEmpty()) {
                ReleaseChangelogSection(
                    release = release,
                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                    initiallyCollapsed = true,
                    previewBulletLimit = 3
                )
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

@Composable
internal fun ReleaseChangelogSection(
    release: ReleaseUpdateInfo,
    contentColor: Color,
    initiallyCollapsed: Boolean = false,
    previewBulletLimit: Int = 3,
    modifier: Modifier = Modifier
) {
    val strings = LocalAppStrings.current
    val lines = remember(release.versionName, release.changelogLines, release.releaseNotes) {
        if (release.changelogLines.isNotEmpty()) {
            release.changelogLines
        } else if (release.releaseNotes.isNotBlank()) {
            listOf(ReleaseChangelogLine(text = release.releaseNotes, isSectionHeader = false))
        } else {
            emptyList()
        }
    }

    if (lines.isEmpty()) return

    val totalBullets = remember(lines) { lines.count { !it.isSectionHeader } }
    var isExpanded by remember(release.versionName, initiallyCollapsed) { mutableStateOf(false) }

    val previewLines = remember(lines, previewBulletLimit) {
        slicePreviewChangelogLines(lines, previewBulletLimit)
    }
    val hasOverflow = totalBullets > previewBulletLimit

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        HorizontalDivider(color = contentColor.copy(alpha = 0.14f))

        if (initiallyCollapsed) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .clickable { isExpanded = !isExpanded }
                    .padding(vertical = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = if (isExpanded) {
                        strings["update.changelog_toggle_hide"]
                    } else {
                        strings["update.changelog_toggle_show"]
                    },
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = contentColor
                )
                Icon(
                    imageVector = if (isExpanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                    contentDescription = null,
                    tint = contentColor,
                    modifier = Modifier.size(18.dp)
                )
            }

            AnimatedVisibility(visible = isExpanded) {
                ChangelogEntriesList(
                    lines = lines,
                    contentColor = contentColor
                )
            }
        } else {
            Text(
                text = strings.format(
                    "update.changelog_header",
                    "version" to release.versionName
                ),
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.SemiBold,
                color = contentColor
            )

            ChangelogEntriesList(
                lines = if (isExpanded || !hasOverflow) lines else previewLines,
                contentColor = contentColor
            )

            if (hasOverflow) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .clickable { isExpanded = !isExpanded }
                        .padding(vertical = 2.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = if (isExpanded) {
                            strings["update.changelog_show_less"]
                        } else {
                            strings.format(
                                "update.changelog_show_more",
                                "count" to totalBullets
                            )
                        },
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = contentColor
                    )
                    Icon(
                        imageVector = if (isExpanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                        contentDescription = null,
                        tint = contentColor,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun ChangelogEntriesList(
    lines: List<ReleaseChangelogLine>,
    contentColor: Color
) {
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        lines.forEachIndexed { index, entry ->
            if (entry.isSectionHeader) {
                Text(
                    text = entry.text,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.SemiBold,
                    color = contentColor.copy(alpha = 0.78f),
                    modifier = Modifier.padding(top = if (index == 0) 0.dp else 4.dp)
                )
            } else {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    Text(
                        text = "•",
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.Bold,
                        color = contentColor.copy(alpha = 0.75f)
                    )
                    Text(
                        text = entry.text,
                        style = MaterialTheme.typography.bodySmall,
                        color = contentColor.copy(alpha = 0.9f),
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }
}

private fun slicePreviewChangelogLines(
    lines: List<ReleaseChangelogLine>,
    bulletLimit: Int
): List<ReleaseChangelogLine> {
    val sliced = mutableListOf<ReleaseChangelogLine>()
    var bulletsSeen = 0
    for (line in lines) {
        if (line.isSectionHeader) {
            if (bulletsSeen >= bulletLimit) break
            sliced += line
        } else {
            if (bulletsSeen >= bulletLimit) break
            sliced += line
            bulletsSeen++
        }
    }
    while (sliced.isNotEmpty() && sliced.last().isSectionHeader) {
        sliced.removeAt(sliced.lastIndex)
    }
    return sliced
}
