package com.leavingcheck.app.data

import kotlinx.serialization.Serializable

@Serializable
data class NfcRecordInfo(
    val index: Int,
    val tnfLabel: String,
    val typeLabel: String,
    val byteSize: Int,
    val decodedValue: String,
    val rawHexPreview: String,
    val rawUtf8Preview: String
)

@Serializable
data class NfcTagDetails(
    val uidHex: String? = null,
    val uidByteLength: Int = 0,
    val manufacturer: String? = null,
    val chipModel: String? = null,
    val nfcForumType: String? = null,
    val usedBytes: Int = 0,
    val maxBytes: Int = 0,
    val isWritable: Boolean = true,
    val canMakeReadOnly: Boolean = false,
    val isNdefFormatted: Boolean = true,
    val technologies: List<String> = emptyList(),
    val atqaHex: String? = null,
    val sakHex: String? = null,
    val maxTransceiveLength: Int? = null,
    val ndefRecordCount: Int = 0,
    val records: List<NfcRecordInfo> = emptyList(),
    val leavingCheckFormatVersion: Int? = null,
    val leavingCheckItemIdPrefix: String? = null,
    val leavingCheckHomeKey: String? = null,
    val leavingCheckHomeName: String? = null,
    val leavingCheckItemTitle: String? = null,
    val leavingCheckWifiSsid: String? = null,
    val aarPackageName: String? = null,
    val inspectedAtEpochMillis: Long = System.currentTimeMillis()
) {
    val freeBytes: Int
        get() = if (maxBytes > 0) (maxBytes - usedBytes).coerceAtLeast(0) else 0

    val usagePercent: Int
        get() = if (maxBytes > 0) {
            ((usedBytes.toFloat() / maxBytes.toFloat()) * 100f).toInt().coerceIn(0, 100)
        } else {
            0
        }
}
