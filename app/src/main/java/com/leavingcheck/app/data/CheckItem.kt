package com.leavingcheck.app.data

import kotlinx.serialization.Serializable
import java.util.UUID

@Serializable
data class CheckItem(
    val id: String = UUID.randomUUID().toString(),
    val homeId: String = DEFAULT_HOME_ID,
    val title: String,
    val previousTitles: List<String> = emptyList(),
    val nfcTagUid: String? = null,
    val needsTagRewrite: Boolean = false,
    val tagWifiOmittedForSpace: Boolean = false,
    val tagDetails: NfcTagDetails? = null,
    val isChecked: Boolean = false,
    val lastCheckedTimestamp: Long? = null
)
