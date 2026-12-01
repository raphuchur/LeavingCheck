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
    data class Success(val tagUidHex: String?) : NfcWriteResult
    data class Error(val message: String) : NfcWriteResult
}

object NfcTagWriter {

    /**
     * Beschreibt einen NFC-Tag mit:
     * 1. Custom MIME-Record (application/vnd.com.leavingcheck.check) mit der Prüfpunkt-ID
     * 2. Android Application Record (AAR) für com.leavingcheck.app
     *
     * Dadurch startet Android beim späteren Dranhalten auch bei geschlossener App
     * direkt LeavingCheck (ohne App-Auswahldialog) und hakt exakt diesen Punkt ab.
     */
    suspend fun writeCheckItemTag(
        tag: Tag,
        itemId: String,
        packageName: String = "com.leavingcheck.app"
    ): NfcWriteResult = withContext(Dispatchers.IO) {
        val mimeRecord = NdefRecord.createMime(
            NfcTagParser.LEAVING_CHECK_MIME_TYPE,
            itemId.toByteArray(Charsets.UTF_8)
        )
        val aarRecord = NdefRecord.createApplicationRecord(packageName)
        val message = NdefMessage(arrayOf(mimeRecord, aarRecord))
        val messageSize = message.toByteArray().size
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
                    if (ndef.maxSize < messageSize) {
                        return@withContext NfcWriteResult.Error(
                            "Speicherplatz auf dem Tag zu klein ($messageSize Bytes benötigt, ${ndef.maxSize} Bytes verfügbar)."
                        )
                    }
                    ndef.writeNdefMessage(message)
                    return@withContext NfcWriteResult.Success(tagUidHex)
                } finally {
                    runCatching { ndef.close() }
                }
            }

            val formatable = NdefFormatable.get(tag)
            if (formatable != null) {
                formatable.connect()
                try {
                    formatable.format(message)
                    return@withContext NfcWriteResult.Success(tagUidHex)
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
}
