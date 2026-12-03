package com.leavingcheck.app.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Nfc
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.data.NfcRecordInfo
import com.leavingcheck.app.data.NfcTagDetails
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.viewmodel.NfcInspectState
import com.leavingcheck.app.viewmodel.NfcWriteStatus

@Composable
fun NfcTagWriterScreen(
    activeHomeName: String,
    items: List<CheckItem>,
    writeStatus: NfcWriteStatus,
    inspectState: NfcInspectState,
    onSelectItemToWrite: (CheckItem) -> Unit,
    onRequestCreateItemToWrite: () -> Unit,
    onCancelWrite: () -> Unit,
    onToggleInspectMode: () -> Unit,
    onClearInspectResult: () -> Unit,
    modifier: Modifier = Modifier
) {
    val strings = LocalAppStrings.current
    val activeTargetId = when (writeStatus) {
        is NfcWriteStatus.ReadyToWrite -> writeStatus.targetItem.id
        is NfcWriteStatus.Writing -> writeStatus.targetItem.id
        is NfcWriteStatus.Error -> writeStatus.targetItem.id
        else -> null
    }
    var expandedItemIds by remember { mutableStateOf(setOf<String>()) }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(
            start = 16.dp,
            end = 16.dp,
            top = 8.dp,
            bottom = 24.dp
        ),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "nfc_writer_status_card") {
            NfcWriterStatusCard(
                activeHomeName = activeHomeName,
                writeStatus = writeStatus,
                onCancelWrite = onCancelWrite,
                onRetry = { item -> onSelectItemToWrite(item) }
            )
        }

        item(key = "nfc_live_inspect_card") {
            NfcLiveInspectCard(
                inspectState = inspectState,
                onToggleInspectMode = onToggleInspectMode,
                onClearResult = onClearInspectResult
            )
        }

        item(key = "nfc_writer_create_button") {
            FilledTonalButton(
                onClick = onRequestCreateItemToWrite,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp),
                shape = RoundedCornerShape(14.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Add,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = "  ${strings.format("nfc.create_and_write", "home" to activeHomeName)}",
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        item(key = "nfc_writer_section_header") {
            Text(
                text = strings.format("nfc.items_header", "home" to activeHomeName),
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        if (items.isEmpty()) {
            item(key = "nfc_writer_empty") {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.surface
                    )
                ) {
                    Text(
                        text = strings.format("nfc.empty_items", "home" to activeHomeName),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            items(items = items, key = { it.id }) { item ->
                val isSelected = activeTargetId == item.id
                val isExpanded = item.id in expandedItemIds
                NfcTargetItemRow(
                    item = item,
                    isSelected = isSelected,
                    isExpanded = isExpanded,
                    onToggleExpand = {
                        expandedItemIds = if (isExpanded) {
                            expandedItemIds - item.id
                        } else {
                            expandedItemIds + item.id
                        }
                    },
                    onWriteClick = { onSelectItemToWrite(item) }
                )
            }
        }
    }
}

@Composable
private fun NfcLiveInspectCard(
    inspectState: NfcInspectState,
    onToggleInspectMode: () -> Unit,
    onClearResult: () -> Unit
) {
    val strings = LocalAppStrings.current
    var resultExpanded by remember(inspectState.lastResult?.inspectedAtEpochMillis) {
        mutableStateOf(true)
    }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        border = if (inspectState.isActive) {
            BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary)
        } else {
            null
        },
        colors = CardDefaults.cardColors(
            containerColor = if (inspectState.isActive) {
                MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)
            } else {
                MaterialTheme.colorScheme.surface
            }
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Rounded.Search,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(24.dp)
                )
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Text(
                        text = if (inspectState.isActive) {
                            strings["nfc.inspect_card_ready_title"]
                        } else {
                            strings["nfc.inspect_card_title"]
                        },
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = when {
                            inspectState.isReading -> strings["nfc.inspect_reading"]
                            inspectState.isActive -> strings["nfc.inspect_card_ready_desc"]
                            else -> strings["nfc.inspect_card_idle_desc"]
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (inspectState.isActive) {
                    OutlinedButton(
                        onClick = onToggleInspectMode,
                        modifier = Modifier.heightIn(min = 44.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = strings["nfc.inspect_stop_btn"],
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                } else {
                    FilledTonalButton(
                        onClick = onToggleInspectMode,
                        modifier = Modifier.heightIn(min = 44.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = strings["nfc.inspect_start_btn"],
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }

            if (inspectState.isReading) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(18.dp),
                        strokeWidth = 2.dp
                    )
                    Text(
                        text = strings["nfc.inspect_reading"],
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            inspectState.errorMessage?.let { errorMsg ->
                Text(
                    text = errorMsg,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }

            inspectState.lastResult?.let { details ->
                HorizontalDivider(
                    thickness = 0.75.dp,
                    color = MaterialTheme.colorScheme.outlineVariant
                )

                val chevronRotation by animateFloatAsState(
                    targetValue = if (resultExpanded) 180f else 0f,
                    animationSpec = tween(durationMillis = 180),
                    label = "live_inspect_chevron"
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { resultExpanded = !resultExpanded }
                        .padding(vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Text(
                            text = listOfNotNull(
                                details.chipModel ?: strings["nfc.inspect_unknown"],
                                details.uidHex
                            ).joinToString(" · "),
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = FontFamily.Monospace,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = if (inspectState.matchedItemTitle != null && inspectState.matchedHomeName != null) {
                                strings.format(
                                    "nfc.inspect_linked_match",
                                    "title" to inspectState.matchedItemTitle,
                                    "home" to inspectState.matchedHomeName
                                )
                            } else {
                                strings["nfc.inspect_unlinked_tag"]
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = if (inspectState.matchedItemTitle != null) {
                                MaterialTheme.colorScheme.primary
                            } else {
                                MaterialTheme.colorScheme.onSurfaceVariant
                            }
                        )
                    }
                    TextButton(
                        onClick = onClearResult,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = strings["nfc.inspect_clear_btn"],
                            style = MaterialTheme.typography.labelMedium
                        )
                    }
                    Icon(
                        imageVector = Icons.Rounded.ExpandMore,
                        contentDescription = if (resultExpanded) {
                            strings["nfc.row_collapse_cd"]
                        } else {
                            strings["nfc.row_expand_cd"]
                        },
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier
                            .size(20.dp)
                            .rotate(chevronRotation)
                    )
                }

                AnimatedVisibility(
                    visible = resultExpanded,
                    enter = expandVertically(animationSpec = tween(200)),
                    exit = shrinkVertically(animationSpec = tween(180))
                ) {
                    NfcTagDetailsPanel(details = details)
                }
            }
        }
    }
}

@Composable
private fun NfcWriterStatusCard(
    activeHomeName: String,
    writeStatus: NfcWriteStatus,
    onCancelWrite: () -> Unit,
    onRetry: (CheckItem) -> Unit
) {
    val strings = LocalAppStrings.current
    when (writeStatus) {
        is NfcWriteStatus.Idle -> {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surfaceVariant,
                    contentColor = MaterialTheme.colorScheme.onSurfaceVariant
                )
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Nfc,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(30.dp)
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            text = strings.format("nfc.idle_title", "home" to activeHomeName),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = strings["nfc.idle_desc"],
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }
        }

        is NfcWriteStatus.ReadyToWrite -> {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                )
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Nfc,
                            contentDescription = null,
                            modifier = Modifier.size(30.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = strings.format(
                                    "nfc.ready_title",
                                    "title" to writeStatus.targetItem.title,
                                    "home" to writeStatus.homeName
                                ),
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = strings["nfc.ready_desc"],
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                    }
                    OutlinedButton(
                        onClick = onCancelWrite,
                        modifier = Modifier.align(Alignment.End)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Text("  ${strings["dialog.cancel"]}")
                    }
                }
            }
        }

        is NfcWriteStatus.Writing -> {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                )
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(28.dp),
                        strokeWidth = 3.dp
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = strings["nfc.writing_title"],
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = strings.format(
                                "nfc.writing_desc",
                                "title" to writeStatus.targetItem.title,
                                "home" to writeStatus.homeName
                            ),
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }
        }

        is NfcWriteStatus.Success -> {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer
                )
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CheckCircle,
                        contentDescription = null,
                        modifier = Modifier.size(30.dp)
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            text = strings.format(
                                "nfc.success_title",
                                "title" to writeStatus.itemTitle
                            ),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                        val uidHint = writeStatus.tagUidHex?.let { "UID $it · " } ?: ""
                        val wifiSuffix = when {
                            writeStatus.wifiSsidIncluded != null -> strings.format(
                                "nfc.success_wifi_included",
                                "wifi" to writeStatus.wifiSsidIncluded
                            )
                            writeStatus.wifiOmittedDueToSpace -> strings["nfc.success_wifi_omitted"]
                            else -> ""
                        }
                        Text(
                            text = strings.format(
                                "nfc.success_desc",
                                "uidPrefix" to uidHint,
                                "home" to writeStatus.homeName,
                                "wifiSuffix" to wifiSuffix,
                                "bytes" to writeStatus.byteCount
                            ),
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }
        }

        is NfcWriteStatus.Error -> {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.errorContainer,
                    contentColor = MaterialTheme.colorScheme.onErrorContainer
                )
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.ErrorOutline,
                            contentDescription = null,
                            modifier = Modifier.size(28.dp)
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = strings["nfc.error_title"],
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = writeStatus.message,
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.End
                    ) {
                        OutlinedButton(onClick = onCancelWrite) {
                            Text(strings["dialog.cancel"])
                        }
                        FilledTonalButton(
                            onClick = { onRetry(writeStatus.targetItem) },
                            modifier = Modifier.padding(start = 8.dp)
                        ) {
                            Text(strings["nfc.retry"])
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun NfcTargetItemRow(
    item: CheckItem,
    isSelected: Boolean,
    isExpanded: Boolean,
    onToggleExpand: () -> Unit,
    onWriteClick: () -> Unit
) {
    val strings = LocalAppStrings.current
    val chevronRotation by animateFloatAsState(
        targetValue = if (isExpanded) 180f else 0f,
        animationSpec = tween(durationMillis = 180),
        label = "item_expand_chevron"
    )
    val details = item.tagDetails

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        border = if (isSelected) {
            BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary)
        } else {
            null
        },
        colors = CardDefaults.cardColors(
            containerColor = if (isSelected) {
                MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f)
            } else {
                MaterialTheme.colorScheme.surface
            }
        )
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onToggleExpand)
                    .padding(start = 16.dp, end = 8.dp, top = 10.dp, bottom = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Rounded.Nfc,
                    contentDescription = null,
                    tint = if (isSelected || !item.nfcTagUid.isNullOrBlank()) {
                        MaterialTheme.colorScheme.primary
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    },
                    modifier = Modifier.size(22.dp)
                )
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Text(
                        text = item.title,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = when {
                            item.needsTagRewrite && !item.nfcTagUid.isNullOrBlank() ->
                                strings["nfc.row_needs_rewrite"]
                            details != null && details.maxBytes > 0 ->
                                strings.format(
                                    "nfc.row_linked_chip",
                                    "chip" to (details.chipModel ?: "NFC"),
                                    "used" to details.usedBytes,
                                    "max" to details.maxBytes
                                )
                            !item.nfcTagUid.isNullOrBlank() ->
                                strings.format("nfc.row_linked_uid", "uid" to item.nfcTagUid)
                            else ->
                                strings["nfc.row_unlinked"]
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = if (item.needsTagRewrite && !item.nfcTagUid.isNullOrBlank()) {
                            MaterialTheme.colorScheme.primary
                        } else {
                            MaterialTheme.colorScheme.onSurfaceVariant
                        },
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Icon(
                    imageVector = Icons.Rounded.ExpandMore,
                    contentDescription = if (isExpanded) {
                        strings["nfc.row_collapse_cd"]
                    } else {
                        strings["nfc.row_expand_cd"]
                    },
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier
                        .size(20.dp)
                        .rotate(chevronRotation)
                )

                TextButton(
                    onClick = onWriteClick,
                    modifier = Modifier.heightIn(min = 48.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp)
                ) {
                    Text(
                        text = if (isSelected) strings["nfc.action_active"] else strings["nfc.action_write"],
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            AnimatedVisibility(
                visible = isExpanded,
                enter = expandVertically(animationSpec = tween(200)),
                exit = shrinkVertically(animationSpec = tween(180))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 16.dp, end = 16.dp, bottom = 14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    HorizontalDivider(
                        thickness = 0.75.dp,
                        color = MaterialTheme.colorScheme.outlineVariant
                    )
                    when {
                        details != null -> NfcTagDetailsPanel(details = details)
                        !item.nfcTagUid.isNullOrBlank() -> {
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                DetailKeyValueRow(
                                    label = strings["nfc.inspect_field_uid"],
                                    value = item.nfcTagUid,
                                    monospace = true
                                )
                                Text(
                                    text = strings["nfc.inspect_no_details_yet"],
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        else -> {
                            Text(
                                text = strings["nfc.inspect_no_tag_yet"],
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun NfcTagDetailsPanel(details: NfcTagDetails) {
    val strings = LocalAppStrings.current
    var showRawData by remember(details.inspectedAtEpochMillis, details.uidHex) {
        mutableStateOf(false)
    }
    val inspectedFormatted = remember(details.inspectedAtEpochMillis, strings.languageCode) {
        strings.formatRelativeTimestamp(details.inspectedAtEpochMillis)
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // 1. Storage Usage Bar & Byte Metrics
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            val usagePercent = details.usagePercent
            val barColor = when {
                usagePercent >= 95 -> MaterialTheme.colorScheme.error
                usagePercent >= 85 -> Color(0xFFD97706)
                else -> MaterialTheme.colorScheme.primary
            }
            val capacityStatusLabel = when {
                details.maxBytes <= 0 -> null
                usagePercent >= 95 -> strings["nfc.inspect_storage_status_full"]
                usagePercent >= 85 -> strings["nfc.inspect_storage_status_tight"]
                else -> null
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = strings["nfc.inspect_storage_title"],
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                if (capacityStatusLabel != null) {
                    Text(
                        text = capacityStatusLabel,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = barColor
                    )
                }
            }

            if (details.maxBytes > 0) {
                val fraction = (details.usedBytes.toFloat() / details.maxBytes.toFloat())
                    .coerceIn(0f, 1f)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(RoundedCornerShape(3.dp))
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(fraction)
                            .clip(RoundedCornerShape(3.dp))
                            .background(barColor)
                    )
                }
                Text(
                    text = strings.format(
                        "nfc.inspect_storage_summary",
                        "used" to details.usedBytes,
                        "max" to details.maxBytes,
                        "percent" to usagePercent,
                        "free" to details.freeBytes
                    ),
                    style = MaterialTheme.typography.bodySmall,
                    fontFamily = FontFamily.Monospace,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            } else {
                Text(
                    text = strings.format("nfc.inspect_storage_unknown", "used" to details.usedBytes),
                    style = MaterialTheme.typography.bodySmall,
                    fontFamily = FontFamily.Monospace,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        HorizontalDivider(thickness = 0.75.dp, color = MaterialTheme.colorScheme.outlineVariant)

        // 2. Hardware & Chip Metadata
        Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text(
                text = strings["nfc.inspect_section_hardware"],
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface
            )
            DetailKeyValueRow(
                label = strings["nfc.inspect_field_chip"],
                value = details.chipModel ?: strings["nfc.inspect_unknown"]
            )
            DetailKeyValueRow(
                label = strings["nfc.inspect_field_manufacturer"],
                value = details.manufacturer ?: strings["nfc.inspect_unknown"]
            )
            details.uidHex?.let { uid ->
                DetailKeyValueRow(
                    label = strings["nfc.inspect_field_uid"],
                    value = if (details.uidByteLength > 0) {
                        strings.format(
                            "nfc.inspect_field_uid_value",
                            "uid" to uid,
                            "bytes" to details.uidByteLength
                        )
                    } else {
                        uid
                    },
                    monospace = true
                )
            }
            details.nfcForumType?.let { forumType ->
                DetailKeyValueRow(
                    label = strings["nfc.inspect_field_forum_type"],
                    value = forumType
                )
            }
            val writeStatusText = when {
                !details.isNdefFormatted -> strings["nfc.inspect_write_unformatted"]
                details.isWritable && details.canMakeReadOnly -> strings["nfc.inspect_write_writable_lockable"]
                details.isWritable -> strings["nfc.inspect_write_writable"]
                else -> strings["nfc.inspect_write_readonly"]
            }
            DetailKeyValueRow(
                label = strings["nfc.inspect_field_write_status"],
                value = writeStatusText
            )
            val rfParts = buildList {
                details.atqaHex?.let { add("ATQA $it") }
                details.sakHex?.let { add("SAK $it") }
                details.maxTransceiveLength?.let { add("Max $it B") }
            }
            if (rfParts.isNotEmpty()) {
                DetailKeyValueRow(
                    label = strings["nfc.inspect_field_rf"],
                    value = rfParts.joinToString(" · "),
                    monospace = true
                )
            }
            if (details.technologies.isNotEmpty()) {
                DetailKeyValueRow(
                    label = strings["nfc.inspect_field_tech"],
                    value = details.technologies.joinToString(" · "),
                    monospace = true
                )
            }
            DetailKeyValueRow(
                label = strings["nfc.inspect_field_inspected"],
                value = inspectedFormatted
            )
        }

        // 3. Decoded LeavingCheck Payload (if present)
        if (details.leavingCheckFormatVersion != null || details.aarPackageName != null) {
            HorizontalDivider(thickness = 0.75.dp, color = MaterialTheme.colorScheme.outlineVariant)
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text(
                    text = strings["nfc.inspect_section_payload"],
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                details.leavingCheckFormatVersion?.let { ver ->
                    val prefixInfo = details.leavingCheckItemIdPrefix?.takeIf { it.isNotBlank() }
                        ?.let { " · ID $it" } ?: ""
                    DetailKeyValueRow(
                        label = strings["nfc.inspect_field_format"],
                        value = "Offline v$ver$prefixInfo",
                        monospace = true
                    )
                }
                details.leavingCheckHomeName?.let { homeName ->
                    val keySuffix = details.leavingCheckHomeKey?.takeIf { it.isNotBlank() }
                        ?.let { " ($it)" } ?: ""
                    DetailKeyValueRow(
                        label = strings["nfc.inspect_field_home"],
                        value = "$homeName$keySuffix"
                    )
                }
                details.leavingCheckItemTitle?.let { itemTitle ->
                    DetailKeyValueRow(
                        label = strings["nfc.inspect_field_item"],
                        value = itemTitle
                    )
                }
                if (details.leavingCheckFormatVersion != null) {
                    DetailKeyValueRow(
                        label = strings["nfc.inspect_field_wifi"],
                        value = details.leavingCheckWifiSsid ?: strings["nfc.inspect_field_wifi_none"]
                    )
                }
                DetailKeyValueRow(
                    label = strings["nfc.inspect_field_aar"],
                    value = details.aarPackageName?.let { pkg ->
                        strings.format("nfc.inspect_aar_present", "pkg" to pkg)
                    } ?: strings["nfc.inspect_aar_missing"],
                    monospace = details.aarPackageName != null
                )
            }
        }

        // 4. All Contained NDEF Records & Secondary Raw Data Toggle
        HorizontalDivider(thickness = 0.75.dp, color = MaterialTheme.colorScheme.outlineVariant)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                text = strings.format("nfc.inspect_section_records", "count" to details.records.size),
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface
            )

            if (details.records.isEmpty()) {
                Text(
                    text = strings["nfc.inspect_records_empty"],
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            } else {
                details.records.forEachIndexed { idx, record ->
                    if (idx > 0) {
                        HorizontalDivider(
                            thickness = 0.5.dp,
                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)
                        )
                    }
                    NdefRecordSummaryBlock(record = record, showRawData = showRawData)
                }

                TextButton(
                    onClick = { showRawData = !showRawData },
                    contentPadding = PaddingValues(horizontal = 4.dp, vertical = 4.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Code,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = if (showRawData) {
                            strings["nfc.inspect_raw_toggle_hide"]
                        } else {
                            strings["nfc.inspect_raw_toggle_show"]
                        },
                        style = MaterialTheme.typography.labelMedium
                    )
                }
            }
        }
    }
}

@Composable
private fun NdefRecordSummaryBlock(
    record: NfcRecordInfo,
    showRawData: Boolean
) {
    val strings = LocalAppStrings.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
        verticalArrangement = Arrangement.spacedBy(3.dp)
    ) {
        Text(
            text = strings.format(
                "nfc.inspect_record_header",
                "index" to record.index,
                "tnf" to record.tnfLabel,
                "bytes" to record.byteSize
            ),
            style = MaterialTheme.typography.labelSmall,
            fontFamily = FontFamily.Monospace,
            color = MaterialTheme.colorScheme.primary
        )
        Text(
            text = record.typeLabel,
            style = MaterialTheme.typography.bodySmall,
            fontFamily = FontFamily.Monospace,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            text = record.decodedValue,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurface
        )

        AnimatedVisibility(
            visible = showRawData,
            enter = expandVertically(animationSpec = tween(180)),
            exit = shrinkVertically(animationSpec = tween(160))
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f))
                    .padding(8.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = "HEX: ${record.rawHexPreview}",
                    style = MaterialTheme.typography.labelSmall,
                    fontFamily = FontFamily.Monospace,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = "UTF-8: ${record.rawUtf8Preview}",
                    style = MaterialTheme.typography.labelSmall,
                    fontFamily = FontFamily.Monospace,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

@Composable
private fun DetailKeyValueRow(
    label: String,
    value: String,
    monospace: Boolean = false
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Top
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(end = 12.dp)
        )
        Text(
            text = value,
            style = MaterialTheme.typography.bodySmall,
            fontFamily = if (monospace) FontFamily.Monospace else FontFamily.Default,
            fontWeight = FontWeight.Medium,
            color = MaterialTheme.colorScheme.onSurface,
            textAlign = TextAlign.End,
            modifier = Modifier.weight(1f, fill = false)
        )
    }
}
