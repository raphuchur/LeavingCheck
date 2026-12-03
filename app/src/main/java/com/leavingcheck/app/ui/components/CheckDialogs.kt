package com.leavingcheck.app.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Nfc
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import com.leavingcheck.app.data.CheckItem
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.viewmodel.NfcWriteStatus
import com.leavingcheck.app.viewmodel.PendingTagRewrite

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
fun NewNfcTagNameDialog(
    createdItem: CheckItem,
    onConfirmName: (String) -> Unit,
    onDismissKeepAutoName: () -> Unit
) {
    val strings = LocalAppStrings.current
    var text by remember(createdItem.id) { mutableStateOf("") }
    val focusRequester = remember { FocusRequester() }

    LaunchedEffect(createdItem.id) {
        focusRequester.requestFocus()
    }

    AlertDialog(
        onDismissRequest = onDismissKeepAutoName,
        title = { Text(strings["dialog.new_nfc_title"]) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = strings.format(
                        "dialog.new_nfc_body",
                        "uid" to (createdItem.nfcTagUid ?: "")
                    ),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    singleLine = true,
                    label = { Text(strings["dialog.new_nfc_label"]) },
                    placeholder = { Text(strings["dialog.new_nfc_placeholder"]) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .focusRequester(focusRequester),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(
                        onDone = { onConfirmName(text) }
                    )
                )
                Text(
                    text = strings.format(
                        "dialog.new_nfc_fallback_hint",
                        "title" to createdItem.title
                    ),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        },
        confirmButton = {
            TextButton(onClick = { onConfirmName(text) }) {
                Text(strings["dialog.save"])
            }
        },
        dismissButton = {
            TextButton(onClick = onDismissKeepAutoName) {
                Text(strings["dialog.later"])
            }
        }
    )
}
