package com.leavingcheck.app.nfc

import android.content.Intent
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.tech.Ndef
import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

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
    val payload: LeavingCheckNfcPayload?,
    val rawNdefMessage: NdefMessage? = null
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

        val tag: Tag? = extractTag(intent)
        val idBytes = tag?.id ?: intent.getByteArrayExtra(NfcAdapter.EXTRA_ID)
        val uidHex = formatUidHex(idBytes)
        val messages = collectNdefMessages(intent, tag)
        val payload = extractPayloadFromMessages(messages)

        if (tag == null && uidHex == null && payload == null) return null
        return ParsedNfcTag(
            tag = tag,
            uidHex = uidHex,
            payload = payload,
            rawNdefMessage = messages.firstOrNull()
        )
    }

    /**
     * Direct hardware fallback for devices/dispatch paths (e.g. Samsung One UI foreground
     * dispatch delivering ACTION_TAG_DISCOVERED without EXTRA_NDEF_MESSAGES or cachedNdefMessage).
     */
    suspend fun readPayloadFromTag(tag: Tag): LeavingCheckNfcPayload? = withContext(Dispatchers.IO) {
        val ndef = Ndef.get(tag) ?: return@withContext null

        // Fast path: check cached message first before touching RF hardware
        ndef.cachedNdefMessage?.let { cached ->
            extractPayloadFromMessages(listOf(cached))?.let { return@withContext it }
        }

        runCatching {
            ndef.connect()
            try {
                val liveMessage = ndef.ndefMessage ?: ndef.cachedNdefMessage
                liveMessage?.let { extractPayloadFromMessages(listOf(it)) }
            } finally {
                runCatching { ndef.close() }
            }
        }.getOrNull()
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

    private fun extractTag(intent: Intent): Tag? {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            runCatching {
                intent.getParcelableExtra(NfcAdapter.EXTRA_TAG, Tag::class.java)
            }.getOrNull()?.let { return it }
        }
        @Suppress("DEPRECATION")
        return intent.getParcelableExtra(NfcAdapter.EXTRA_TAG) as? Tag
    }

    private fun collectNdefMessages(intent: Intent, tag: Tag?): List<NdefMessage> {
        val messages = mutableListOf<NdefMessage>()

        // 1. Cached NDEF message directly from the Tag object (immune to EXTRA_NDEF_MESSAGES
        //    being dropped on ACTION_TAG_DISCOVERED / ACTION_TECH_DISCOVERED or Android 13+ array casts)
        tag?.let { t ->
            runCatching { Ndef.get(t)?.cachedNdefMessage }.getOrNull()?.let { messages.add(it) }
        }

        // 2. Untyped EXTRA_NDEF_MESSAGES extraction (avoids Android 13+ Parcelable[] vs NdefMessage[] bug)
        @Suppress("DEPRECATION")
        val untypedExtras = runCatching {
            intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES)
                ?.mapNotNull { it as? NdefMessage }
        }.getOrNull().orEmpty()
        messages.addAll(untypedExtras)

        // 3. Typed API 33+ fallback if untyped was empty
        if (messages.isEmpty() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val typedExtras = runCatching {
                intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES, NdefMessage::class.java)
                    ?.toList()
            }.getOrNull().orEmpty()
            messages.addAll(typedExtras)
        }

        return messages
    }

    private fun extractPayloadFromMessages(messages: List<NdefMessage>): LeavingCheckNfcPayload? {
        // First pass: exact MIME type match
        for (message in messages) {
            for (record in message.records) {
                val mimeMatches = record.toMimeType()
                    ?.trim()
                    ?.equals(LEAVING_CHECK_MIME_TYPE, ignoreCase = true) == true ||
                    (record.tnf == NdefRecord.TNF_MIME_MEDIA &&
                        String(record.type, Charsets.UTF_8).trim()
                            .equals(LEAVING_CHECK_MIME_TYPE, ignoreCase = true))

                if (mimeMatches) {
                    val rawPayload = String(record.payload, Charsets.UTF_8)
                    val parsed = parsePayloadString(rawPayload)
                    if (parsed != null) return parsed
                }
            }
        }

        // Second pass: resilient v3/v2 signature match in case an OEM altered the MIME record framing
        for (message in messages) {
            for (record in message.records) {
                if (record.payload.isEmpty()) continue
                val rawPayload = String(record.payload, Charsets.UTF_8).trim()
                if (rawPayload.startsWith("3|") || rawPayload.startsWith("2|")) {
                    val parsed = parsePayloadString(rawPayload)
                    if (parsed != null && parsed.version >= 2 && !parsed.homeShareKey.isNullOrBlank()) {
                        return parsed
                    }
                }
            }
        }

        return null
    }
}
