package com.leavingcheck.app.nfc

import android.nfc.FormatException
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.Tag
import android.nfc.TagLostException
import android.nfc.tech.Ndef
import android.nfc.tech.NdefFormatable
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException

sealed interface NfcWriteResult {
    data class Success(val tagUidHex: String?, val byteCount: Int) : NfcWriteResult
    data class Error(val message: String) : NfcWriteResult
}

object NfcTagWriter {

    private const val DEFAULT_NTAG213_MAX_BYTES = 137

    /**
     * Beschreibt einen NFC-Tag mit:
     * 1. Custom MIME-Record (application/vnd.com.leavingcheck.check) im kompakten Offline-Format v2:
     *    2|<itemId8>|<homeShareKey8>|<homeName>|<itemTitle>
     * 2. Android Application Record (AAR) für com.leavingcheck.app
     *
     * Passt die Namenslänge bei Bedarf dynamisch an die Tag-Kapazität an (z. B. NTAG213 mit 137 Bytes),
     * damit auch zweite Geräte (z. B. Partner-Handy) Zuhause & Prüfpunkt-Namen 100 % offline erkennen.
     */
    suspend fun writeCheckItemTag(
        tag: Tag,
        itemId: String,
        itemTitle: String,
        homeShareKey: String,
        homeName: String,
        packageName: String = "com.leavingcheck.app"
    ): NfcWriteResult = withContext(Dispatchers.IO) {
        val tagUidHex = NfcTagParser.formatUidHex(tag.id)

        try {
            val ndef = Ndef.get(tag)
            if (ndef != null) {
                ndef.connect()
                try {
                    if (!ndef.isWritable) {
                        return@withContext NfcWriteResult.Error(
                            "Dieser NFC-Sticker ist schreibgeschützt und kann nicht beschrieben werden."
                        )
                    }
                    val message = buildFittingMessage(
                        itemId = itemId,
                        itemTitle = itemTitle,
                        homeShareKey = homeShareKey,
                        homeName = homeName,
                        packageName = packageName,
                        maxBytes = ndef.maxSize
                    )
                    val messageSize = message.toByteArray().size
                    if (ndef.maxSize < messageSize) {
                        return@withContext NfcWriteResult.Error(
                            "Speicherplatz auf dem Tag zu klein ($messageSize Bytes benötigt, ${ndef.maxSize} Bytes verfügbar)."
                        )
                    }
                    ndef.writeNdefMessage(message)
                    return@withContext NfcWriteResult.Success(tagUidHex, messageSize)
                } finally {
                    runCatching { ndef.close() }
                }
            }

            val formatable = NdefFormatable.get(tag)
            if (formatable != null) {
                formatable.connect()
                try {
                    val message = buildFittingMessage(
                        itemId = itemId,
                        itemTitle = itemTitle,
                        homeShareKey = homeShareKey,
                        homeName = homeName,
                        packageName = packageName,
                        maxBytes = DEFAULT_NTAG213_MAX_BYTES
                    )
                    formatable.format(message)
                    return@withContext NfcWriteResult.Success(tagUidHex, message.toByteArray().size)
                } finally {
                    runCatching { formatable.close() }
                }
            }

            NfcWriteResult.Error(
                "Dieser NFC-Tag unterstützt kein NDEF-Format (empfohlen: NTAG213/215/216)."
            )
        } catch (_: TagLostException) {
            NfcWriteResult.Error(
                "Verbindung verloren – halte den NFC-Sticker ca. 1 Sekunde ruhig ans Gerät."
            )
        } catch (_: FormatException) {
            NfcWriteResult.Error(
                "Der NFC-Tag konnte nicht im NDEF-Format beschrieben werden."
            )
        } catch (_: IOException) {
            NfcWriteResult.Error(
                "Schreibfehler – bitte Sticker ruhig an die NFC-Antenne halten und erneut versuchen."
            )
        } catch (e: Exception) {
            NfcWriteResult.Error(
                e.localizedMessage ?: "Unbekannter Fehler beim Beschreiben des NFC-Tags."
            )
        }
    }

    private fun buildFittingMessage(
        itemId: String,
        itemTitle: String,
        homeShareKey: String,
        homeName: String,
        packageName: String,
        maxBytes: Int
    ): NdefMessage {
        val shortItemId = itemId.replace("-", "").take(8).lowercase()
        val shortHomeKey = homeShareKey.replace("-", "").take(8).lowercase()
        var safeHome = sanitizeField(homeName)
        var safeTitle = sanitizeField(itemTitle)

        var message = createMessage(shortItemId, shortHomeKey, safeHome, safeTitle, packageName)
        while (message.toByteArray().size > maxBytes && (safeHome.length > 6 || safeTitle.length > 8)) {
            if (safeTitle.length >= safeHome.length && safeTitle.length > 8) {
                safeTitle = safeTitle.dropLast(1).trimEnd()
            } else if (safeHome.length > 6) {
                safeHome = safeHome.dropLast(1).trimEnd()
            } else {
                break
            }
            message = createMessage(shortItemId, shortHomeKey, safeHome, safeTitle, packageName)
        }
        return message
    }

    private fun sanitizeField(value: String): String =
        value.replace("|", " ").replace("\n", " ").trim()

    private fun createMessage(
        shortItemId: String,
        shortHomeKey: String,
        homeName: String,
        itemTitle: String,
        packageName: String
    ): NdefMessage {
        val payload = "2|$shortItemId|$shortHomeKey|$homeName|$itemTitle"
        val mimeRecord = NdefRecord.createMime(
            NfcTagParser.LEAVING_CHECK_MIME_TYPE,
            payload.toByteArray(Charsets.UTF_8)
        )
        val aarRecord = NdefRecord.createApplicationRecord(packageName)
        return NdefMessage(arrayOf(mimeRecord, aarRecord))
    }
}
