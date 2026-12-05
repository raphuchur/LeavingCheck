package com.leavingcheck.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Nfc
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.data.HomeProfile
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.viewmodel.NfcWriteStatus
import com.leavingcheck.app.viewmodel.PendingTagRewrite
import com.leavingcheck.app.viewmodel.PendingUnknownNfcTag
import com.leavingcheck.app.viewmodel.UnknownNfcTagStep

@Composable
fun AddOrRenameItemDialog(
    title: String,
    initialValue: String,
    confirmLabel: String,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    val strings = LocalAppStrings.current
    var text by remember(initialValue) { mutableStateOf(initialValue) }
    val focusRequester = remember { FocusRequester() }

    LaunchedEffect(Unit) {
        focusRequester.requestFocus()
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(
                value = text,
                onValueChange = { text = it },
                singleLine = true,
                label = { Text(strings["dialog.item_label"]) },
                placeholder = { Text(strings["dialog.item_placeholder"]) },
                modifier = Modifier
                    .fillMaxWidth()
                    .focusRequester(focusRequester),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(
                    onDone = {
                        if (text.isNotBlank()) onConfirm(text)
                    }
                )
            )
        },
        confirmButton = {
            TextButton(
                enabled = text.isNotBlank(),
                onClick = { onConfirm(text) }
            ) {
                Text(confirmLabel)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(strings["dialog.cancel"])
            }
        }
    )
}

@Composable
fun RenameHomeDialog(
    currentName: String,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    val strings = LocalAppStrings.current
    var text by remember(currentName) { mutableStateOf(currentName) }
    val focusRequester = remember { FocusRequester() }

    LaunchedEffect(Unit) {
        focusRequester.requestFocus()
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(strings["dialog.rename_home_title"]) },
        text = {
            OutlinedTextField(
                value = text,
                onValueChange = { text = it },
                singleLine = true,
                label = { Text(strings["dialog.rename_home_label"]) },
                placeholder = { Text(strings["dialog.rename_home_placeholder"]) },
                modifier = Modifier
                    .fillMaxWidth()
                    .focusRequester(focusRequester),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(
                    onDone = {
                        if (text.isNotBlank()) onConfirm(text)
                    }
                )
            )
        },
        confirmButton = {
            TextButton(
                enabled = text.isNotBlank(),
                onClick = { onConfirm(text) }
            ) {
                Text(strings["dialog.save"])
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(strings["dialog.cancel"])
            }
        }
    )
}

@Composable
fun TagRewritePromptDialog(
    pending: PendingTagRewrite,
    writeStatus: NfcWriteStatus,
    onDismissLater: () -> Unit
) {
    val strings = LocalAppStrings.current
    val isWriting = writeStatus is NfcWriteStatus.Writing
    val errorMsg = (writeStatus as? NfcWriteStatus.Error)?.message

    AlertDialog(
        onDismissRequest = { if (!isWriting) onDismissLater() },
        icon = {
            Icon(
                imageVector = Icons.Rounded.Nfc,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary
            )
        },
        title = { Text(strings["dialog.rewrite_tag_title"]) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CheckCircle,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.secondary,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = strings.format(
                            "dialog.rewrite_tag_checked_badge",
                            "title" to pending.item.title
                        ),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.secondary
                    )
                }

                Text(
                    text = strings["dialog.rewrite_tag_desc"],
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                val hasChangeDetails = pending.outdatedTagFormat ||
                    pending.outdatedTagHomeName != null ||
                    pending.outdatedTagItemTitle != null ||
                    pending.wifiUpdateNeeded

                if (hasChangeDetails) {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        colors = CardDefaults.cardColors(
                            containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f)
                        )
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            if (pending.outdatedTagFormat) {
                                Text(
                                    text = strings["dialog.rewrite_tag_format_upgrade"],
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                            pending.outdatedTagHomeName?.let { oldHome ->
                                Text(
                                    text = strings.format(
                                        "dialog.rewrite_tag_home_change",
                                        "old" to oldHome,
                                        "new" to pending.home.name
                                    ),
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                            pending.outdatedTagItemTitle?.let { oldTitle ->
                                Text(
                                    text = strings.format(
                                        "dialog.rewrite_tag_item_change",
                                        "old" to oldTitle,
                                        "new" to pending.item.title
                                    ),
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                            if (pending.wifiUpdateNeeded) {
                                val targetWifi = pending.home.primaryWifiSsid
                                val oldWifi = pending.outdatedTagWifiSsid
                                val wifiLine = when {
                                    oldWifi == null && targetWifi != null -> strings.format(
                                        "dialog.rewrite_tag_wifi_add",
                                        "wifi" to targetWifi
                                    )
                                    oldWifi != null && targetWifi == null -> strings.format(
                                        "dialog.rewrite_tag_wifi_remove",
                                        "old" to oldWifi
                                    )
                                    oldWifi != null && targetWifi != null -> strings.format(
                                        "dialog.rewrite_tag_wifi_change",
                                        "old" to oldWifi,
                                        "new" to targetWifi
                                    )
                                    else -> null
                                }
                                wifiLine?.let { line ->
                                    Text(
                                        text = line,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Medium
                                    )
                                }
                            }
                        }
                    }
                }

                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = if (errorMsg != null) {
                            MaterialTheme.colorScheme.errorContainer
                        } else {
                            MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.65f)
                        }
                    )
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        when {
                            isWriting -> {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp
                                )
                                Text(
                                    text = strings["dialog.rewrite_tag_writing"],
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.Medium
                                )
                            }

                            errorMsg != null -> {
                                Icon(
                                    imageVector = Icons.Rounded.ErrorOutline,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onErrorContainer,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = errorMsg,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onErrorContainer
                                )
                            }

                            else -> {
                                Icon(
                                    imageVector = Icons.Rounded.Nfc,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = strings["dialog.rewrite_tag_ready_hint"],
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onPrimaryContainer
                                )
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !isWriting,
                onClick = onDismissLater
            ) {
                Text(strings["dialog.later"])
            }
        }
    )
}

@Composable
fun UnknownNfcTagSetupDialog(
    pending: PendingUnknownNfcTag,
    homes: List<HomeProfile>,
    allItems: List<CheckItem>,
    writeStatus: NfcWriteStatus,
    onSelectHome: (String) -> Unit,
    onBackToHomeSelect: () -> Unit,
    onEquipExistingItem: (String) -> Unit,
    onCreateNewItem: (String) -> Unit,
    onConfirmDirectName: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val strings = LocalAppStrings.current
    val isWriting = writeStatus is NfcWriteStatus.Writing
    val writeErrorMsg = (writeStatus as? NfcWriteStatus.Error)?.message

    val selectedHome = remember(pending.selectedHomeId, homes) {
        homes.firstOrNull { it.id == pending.selectedHomeId }
    }
    val untaggedItemsInHome = remember(pending.selectedHomeId, allItems) {
        val homeId = pending.selectedHomeId ?: return@remember emptyList()
        allItems.filter { it.homeId == homeId && it.nfcTagUid.isNullOrBlank() }
    }

    var chooseNewMode by remember(pending.tagUidHex, pending.selectedHomeId) { mutableStateOf(false) }
    var newItemName by remember(pending.tagUidHex, pending.step, pending.linkedItem?.id) {
        mutableStateOf("")
    }
    val focusRequester = remember { FocusRequester() }

    LaunchedEffect(pending.step, chooseNewMode) {
        if (pending.step == UnknownNfcTagStep.NAME_DIRECT ||
            (pending.step == UnknownNfcTagStep.CHOOSE_ACTION && chooseNewMode)
        ) {
            runCatching { focusRequester.requestFocus() }
        }
    }

    val titleText = when (pending.step) {
        UnknownNfcTagStep.SELECT_HOME -> strings["dialog.unknown_nfc_select_home_title"]
        UnknownNfcTagStep.CHOOSE_ACTION -> strings["dialog.unknown_nfc_choose_title"]
        UnknownNfcTagStep.NAME_DIRECT -> strings["dialog.unknown_nfc_direct_title"]
        UnknownNfcTagStep.OFFER_WRITE -> strings["dialog.unknown_nfc_write_title"]
    }

    val tagMetaLine = remember(pending.tagUidHex, pending.tagDetails) {
        val chip = pending.tagDetails?.chipModel?.takeIf { it.isNotBlank() }
        if (chip != null) "$chip · ${pending.tagUidHex}" else pending.tagUidHex
    }

    AlertDialog(
        onDismissRequest = { if (!isWriting) onDismiss() },
        icon = {
            Icon(
                imageVector = if (pending.step == UnknownNfcTagStep.OFFER_WRITE) {
                    Icons.Rounded.CheckCircle
                } else {
                    Icons.Rounded.Nfc
                },
                contentDescription = null,
                tint = if (pending.step == UnknownNfcTagStep.OFFER_WRITE) {
                    MaterialTheme.colorScheme.secondary
                } else {
                    MaterialTheme.colorScheme.primary
                }
            )
        },
        title = { Text(titleText) },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = tagMetaLine,
                    style = MaterialTheme.typography.labelSmall,
                    fontFamily = FontFamily.Monospace,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                when (pending.step) {
                    UnknownNfcTagStep.SELECT_HOME -> {
                        Text(
                            text = if (!pending.detectedWifiSsid.isNullOrBlank()) {
                                strings.format(
                                    "dialog.unknown_nfc_select_home_desc_wifi",
                                    "wifi" to pending.detectedWifiSsid
                                )
                            } else {
                                strings["dialog.unknown_nfc_select_home_desc_no_wifi"]
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            homes.forEach { home ->
                                val untaggedCount = allItems.count {
                                    it.homeId == home.id && it.nfcTagUid.isNullOrBlank()
                                }
                                val countLabel = when (untaggedCount) {
                                    0 -> strings["dialog.unknown_nfc_home_all_tagged"]
                                    1 -> strings["dialog.unknown_nfc_home_untagged_one"]
                                    else -> strings.format(
                                        "dialog.unknown_nfc_home_untagged_many",
                                        "count" to untaggedCount
                                    )
                                }
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
                                    border = BorderStroke(
                                        1.dp,
                                        MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)
                                    ),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(12.dp))
                                        .clickable { onSelectHome(home.id) }
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .heightIn(min = 52.dp)
                                            .padding(horizontal = 12.dp, vertical = 10.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Home,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.primary,
                                            modifier = Modifier.size(20.dp)
                                        )
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = home.name,
                                                style = MaterialTheme.typography.bodyMedium,
                                                fontWeight = FontWeight.SemiBold,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                            Text(
                                                text = countLabel,
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                        Icon(
                                            imageVector = Icons.Rounded.ChevronRight,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    UnknownNfcTagStep.CHOOSE_ACTION -> {
                        val homeName = selectedHome?.name ?: homes.first().name
                        val homeContextText = if (pending.wifiMatchedHomeId != null &&
                            !pending.detectedWifiSsid.isNullOrBlank()
                        ) {
                            strings.format(
                                "dialog.unknown_nfc_wifi_context",
                                "home" to homeName,
                                "wifi" to pending.detectedWifiSsid
                            )
                        } else {
                            strings.format("dialog.unknown_nfc_home_context", "home" to homeName)
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = homeContextText,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                                fontWeight = FontWeight.Medium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            if (homes.size > 1 && pending.wifiMatchedHomeId == null) {
                                TextButton(onClick = onBackToHomeSelect) {
                                    Text(
                                        text = strings["dialog.unknown_nfc_change_home"],
                                        style = MaterialTheme.typography.labelSmall
                                    )
                                }
                            }
                        }

                        // Segmented mode toggle: Existing vs. Create new
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(4.dp),
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(9.dp),
                                    color = if (!chooseNewMode) {
                                        MaterialTheme.colorScheme.surface
                                    } else {
                                        MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0f)
                                    },
                                    shadowElevation = if (!chooseNewMode) 1.dp else 0.dp,
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(9.dp))
                                        .clickable { chooseNewMode = false }
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .heightIn(min = 40.dp)
                                            .padding(horizontal = 8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.Center
                                    ) {
                                        Text(
                                            text = strings["dialog.unknown_nfc_mode_existing"],
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = if (!chooseNewMode) FontWeight.SemiBold else FontWeight.Medium,
                                            color = if (!chooseNewMode) {
                                                MaterialTheme.colorScheme.onSurface
                                            } else {
                                                MaterialTheme.colorScheme.onSurfaceVariant
                                            },
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                                Surface(
                                    shape = RoundedCornerShape(9.dp),
                                    color = if (chooseNewMode) {
                                        MaterialTheme.colorScheme.surface
                                    } else {
                                        MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0f)
                                    },
                                    shadowElevation = if (chooseNewMode) 1.dp else 0.dp,
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(9.dp))
                                        .clickable { chooseNewMode = true }
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .heightIn(min = 40.dp)
                                            .padding(horizontal = 8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.Center
                                    ) {
                                        Text(
                                            text = strings["dialog.unknown_nfc_mode_new"],
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = if (chooseNewMode) FontWeight.SemiBold else FontWeight.Medium,
                                            color = if (chooseNewMode) {
                                                MaterialTheme.colorScheme.onSurface
                                            } else {
                                                MaterialTheme.colorScheme.onSurfaceVariant
                                            },
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            }
                        }

                        if (!chooseNewMode) {
                            Text(
                                text = strings["dialog.unknown_nfc_existing_hint"],
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )

                            Column(modifier = Modifier.fillMaxWidth()) {
                                untaggedItemsInHome.forEachIndexed { index, item ->
                                    if (index > 0) {
                                        HorizontalDivider(
                                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
                                        )
                                    }
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(8.dp))
                                            .clickable { onEquipExistingItem(item.id) }
                                            .heightIn(min = 48.dp)
                                            .padding(horizontal = 6.dp, vertical = 10.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        Text(
                                            text = item.title,
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.Medium,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.weight(1f)
                                        )
                                        Icon(
                                            imageVector = Icons.Rounded.ChevronRight,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                            }
                        } else {
                            Text(
                                text = strings.format(
                                    "dialog.unknown_nfc_new_hint",
                                    "home" to homeName
                                ),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )

                            OutlinedTextField(
                                value = newItemName,
                                onValueChange = { newItemName = it },
                                singleLine = true,
                                label = { Text(strings["dialog.new_nfc_label"]) },
                                placeholder = { Text(strings["dialog.new_nfc_placeholder"]) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .focusRequester(focusRequester),
                                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                                keyboardActions = KeyboardActions(
                                    onDone = { onCreateNewItem(newItemName) }
                                )
                            )
                        }
                    }

                    UnknownNfcTagStep.NAME_DIRECT -> {
                        val homeName = pending.linkedHome?.name ?: selectedHome?.name ?: homes.first().name
                        val autoTitle = pending.linkedItem?.title ?: ""
                        if (pending.wifiMatchedHomeId != null && !pending.detectedWifiSsid.isNullOrBlank()) {
                            Text(
                                text = strings.format(
                                    "dialog.unknown_nfc_wifi_context",
                                    "home" to homeName,
                                    "wifi" to pending.detectedWifiSsid
                                ),
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                                fontWeight = FontWeight.Medium
                            )
                        }

                        Text(
                            text = strings.format(
                                "dialog.unknown_nfc_direct_desc",
                                "home" to homeName
                            ),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        OutlinedTextField(
                            value = newItemName,
                            onValueChange = { newItemName = it },
                            singleLine = true,
                            label = { Text(strings["dialog.new_nfc_label"]) },
                            placeholder = { Text(strings["dialog.new_nfc_placeholder"]) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .focusRequester(focusRequester),
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                            keyboardActions = KeyboardActions(
                                onDone = { onConfirmDirectName(newItemName) }
                            )
                        )

                        Text(
                            text = strings.format(
                                "dialog.new_nfc_fallback_hint",
                                "title" to autoTitle
                            ),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    UnknownNfcTagStep.OFFER_WRITE -> {
                        val linkedTitle = pending.linkedItem?.title ?: ""
                        val linkedHomeName = pending.linkedHome?.name ?: selectedHome?.name ?: homes.first().name

                        Text(
                            text = strings.format(
                                "dialog.unknown_nfc_write_linked_badge",
                                "title" to linkedTitle,
                                "home" to linkedHomeName
                            ),
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.secondary
                        )

                        Text(
                            text = strings["dialog.unknown_nfc_write_desc"],
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                            colors = CardDefaults.cardColors(
                                containerColor = if (writeErrorMsg != null) {
                                    MaterialTheme.colorScheme.errorContainer
                                } else {
                                    MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.65f)
                                }
                            )
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                when {
                                    isWriting -> {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(18.dp),
                                            strokeWidth = 2.dp
                                        )
                                        Text(
                                            text = strings["dialog.unknown_nfc_write_writing"],
                                            style = MaterialTheme.typography.bodySmall,
                                            fontWeight = FontWeight.Medium
                                        )
                                    }

                                    writeErrorMsg != null -> {
                                        Icon(
                                            imageVector = Icons.Rounded.ErrorOutline,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.onErrorContainer,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Text(
                                            text = writeErrorMsg,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onErrorContainer
                                        )
                                    }

                                    else -> {
                                        Icon(
                                            imageVector = Icons.Rounded.Nfc,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.onPrimaryContainer,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Text(
                                            text = strings["dialog.unknown_nfc_write_ready_hint"],
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onPrimaryContainer
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            when (pending.step) {
                UnknownNfcTagStep.SELECT_HOME -> {
                    TextButton(onClick = onDismiss) {
                        Text(strings["dialog.cancel"])
                    }
                }

                UnknownNfcTagStep.CHOOSE_ACTION -> {
                    if (chooseNewMode) {
                        Button(onClick = { onCreateNewItem(newItemName) }) {
                            Text(strings["dialog.unknown_nfc_create_btn"])
                        }
                    } else {
                        TextButton(onClick = onDismiss) {
                            Text(strings["dialog.cancel"])
                        }
                    }
                }

                UnknownNfcTagStep.NAME_DIRECT -> {
                    Button(onClick = { onConfirmDirectName(newItemName) }) {
                        Text(strings["dialog.save"])
                    }
                }

                UnknownNfcTagStep.OFFER_WRITE -> {
                    TextButton(
                        enabled = !isWriting,
                        onClick = onDismiss
                    ) {
                        Text(strings["dialog.unknown_nfc_write_done_btn"])
                    }
                }
            }
        },
        dismissButton = {
            when (pending.step) {
                UnknownNfcTagStep.CHOOSE_ACTION -> {
                    if (chooseNewMode) {
                        TextButton(onClick = onDismiss) {
                            Text(strings["dialog.cancel"])
                        }
                    }
                }

                UnknownNfcTagStep.NAME_DIRECT -> {
                    TextButton(onClick = onDismiss) {
                        Text(strings["dialog.later"])
                    }
                }

                else -> Unit
            }
        }
    )
}
