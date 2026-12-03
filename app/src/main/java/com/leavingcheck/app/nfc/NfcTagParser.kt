package com.leavingcheck.app.nfc

import android.content.Intent
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.os.Build

data class LeavingCheckNfcPayload(
    val version: Int,
    val itemIdOrPrefix: String,
    val homeShareKey: String? = null,
    val homeName: String? = null,
    val itemTitle: String? = null,
    val wifiSsid: String? = null
)

data class ParsedNfcTag(
    val tag: Tag?,
    val uidHex: String?,
    val payload: LeavingCheckNfcPayload?
) {
    val checkItemId: String? get() = payload?.itemIdOrPrefix
}

object NfcTagParser {

    const val LEAVING_CHECK_MIME_TYPE = "application/vnd.com.leavingcheck.check"

    private val nfcActions = setOf(
        NfcAdapter.ACTION_NDEF_DISCOVERED,
        NfcAdapter.ACTION_TECH_DISCOVERED,
        NfcAdapter.ACTION_TAG_DISCOVERED
    )

    fun parseIntent(intent: Intent?): ParsedNfcTag? {
        if (intent == null || intent.action !in nfcActions) return null

        val tag: Tag? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(NfcAdapter.EXTRA_TAG, Tag::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(NfcAdapter.EXTRA_TAG)
        }

        val idBytes = tag?.id ?: intent.getByteArrayExtra(NfcAdapter.EXTRA_ID)
        val uidHex = formatUidHex(idBytes)
        val payload = extractLeavingCheckPayload(intent)

        if (tag == null && uidHex == null && payload == null) return null
        return ParsedNfcTag(tag = tag, uidHex = uidHex, payload = payload)
    }

    fun extractTagUidHex(intent: Intent?): String? = parseIntent(intent)?.uidHex

    fun formatUidHex(idBytes: ByteArray?): String? {
        if (idBytes == null || idBytes.isEmpty()) return null
        return idBytes.joinToString(separator = ":") { byte ->
            "%02X".format(byte.toInt() and 0xFF)
        }
    }

    /**
     * Decodes compact Offline format v3:
     *   3|<itemId6>|<homeShareKey8>|<homeName>|<itemTitle>|<wifiSsid>
     * as well as legacy v2:
     *   2|<itemId8>|<homeShareKey8>|<homeName>|<itemTitle>
     * and v1 (item ID only).
     */
    fun parsePayloadString(raw: String): LeavingCheckNfcPayload? {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return null

        if (trimmed.startsWith("3|")) {
            val parts = trimmed.split("|", limit = 6)
            if (parts.size >= 5) {
                val itemPrefix = parts[1].trim()
                val homeKey = parts[2].trim().takeIf { it.isNotEmpty() }
                val homeName = parts[3].trim().takeIf { it.isNotEmpty() }
                val itemTitle = parts[4].trim().takeIf { it.isNotEmpty() }
                val wifiSsid = parts.getOrNull(5)?.trim()?.takeIf { it.isNotEmpty() }
                if (itemPrefix.isNotEmpty() || itemTitle != null) {
                    return LeavingCheckNfcPayload(
                        version = 3,
                        itemIdOrPrefix = itemPrefix,
                        homeShareKey = homeKey,
                        homeName = homeName,
                        itemTitle = itemTitle,
                        wifiSsid = wifiSsid
                    )
                }
            }
        }

        if (trimmed.startsWith("2|")) {
            val parts = trimmed.split("|", limit = 5)
            if (parts.size >= 5) {
                val itemPrefix = parts[1].trim()
                val homeKey = parts[2].trim().takeIf { it.isNotEmpty() }
                val homeName = parts[3].trim().takeIf { it.isNotEmpty() }
                val itemTitle = parts[4].trim().takeIf { it.isNotEmpty() }
                if (itemPrefix.isNotEmpty() || itemTitle != null) {
                    return LeavingCheckNfcPayload(
                        version = 2,
                        itemIdOrPrefix = itemPrefix,
                        homeShareKey = homeKey,
                        homeName = homeName,
                        itemTitle = itemTitle
                    )
                }
            }
        }

        return LeavingCheckNfcPayload(
            version = 1,
            itemIdOrPrefix = trimmed
        )
    }

    private fun extractLeavingCheckPayload(intent: Intent): LeavingCheckNfcPayload? {
        val messages: List<NdefMessage> = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES, NdefMessage::class.java)
                ?.toList()
                .orEmpty()
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES)
                ?.mapNotNull { it as? NdefMessage }
                .orEmpty()
        }

        for (message in messages) {
            for (record in message.records) {
                if (record.tnf == NdefRecord.TNF_MIME_MEDIA) {
                    val mime = String(record.type, Charsets.UTF_8)
                    if (mime.equals(LEAVING_CHECK_MIME_TYPE, ignoreCase = true)) {
                        val rawPayload = String(record.payload, Charsets.UTF_8)
                        val parsed = parsePayloadString(rawPayload)
                        if (parsed != null) return parsed
                    }
                }
            }
        }
        return null
    }
}
