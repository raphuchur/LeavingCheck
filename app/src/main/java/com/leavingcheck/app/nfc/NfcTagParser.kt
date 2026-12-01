package com.leavingcheck.app.nfc

import android.content.Intent
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.os.Build

data class ParsedNfcTag(
    val tag: Tag?,
    val uidHex: String?,
    val checkItemId: String?
)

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
        val checkItemId = extractLeavingCheckItemId(intent)

        if (tag == null && uidHex == null && checkItemId == null) return null
        return ParsedNfcTag(tag = tag, uidHex = uidHex, checkItemId = checkItemId)
    }

    fun extractTagUidHex(intent: Intent?): String? = parseIntent(intent)?.uidHex

    fun formatUidHex(idBytes: ByteArray?): String? {
        if (idBytes == null || idBytes.isEmpty()) return null
        return idBytes.joinToString(separator = ":") { byte ->
            "%02X".format(byte.toInt() and 0xFF)
        }
    }

    private fun extractLeavingCheckItemId(intent: Intent): String? {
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
                        val payloadId = String(record.payload, Charsets.UTF_8).trim()
                        if (payloadId.isNotEmpty()) {
                            return payloadId
                        }
                    }
                }
            }
        }
        return null
    }
}
