package com.leavingcheck.app.nfc

import android.nfc.FormatException
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.Tag
import android.nfc.TagLostException
import android.nfc.tech.Ndef
import android.nfc.tech.NdefFormatable
import com.leavingcheck.app.data.NfcTagDetails
import com.leavingcheck.app.i18n.AppStrings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException

sealed interface NfcWriteResult {
    data class Success(
        val tagUidHex: String?,
        val byteCount: Int,
        val wifiSsidIncluded: String? = null,
        val wifiOmittedDueToSpace: Boolean = false,
        val tagDetails: NfcTagDetails? = null
    ) : NfcWriteResult

    data class Error(val message: String) : NfcWriteResult
}

private data class BuiltNdefPayload(
    val message: NdefMessage,
    val wifiSsidIncluded: String?,
    val wifiOmittedDueToSpace: Boolean
)

object NfcTagWriter {

    private const val DEFAULT_NTAG213_MAX_BYTES = 137

    /**
     * Writes an NFC tag with:
     * 1. Custom MIME record (application/vnd.com.leavingcheck.check) in compact Offline v3 format:
     *    3|<itemId6>|<homeShareKey8>|<homeName>|<itemTitle>|<wifiSsid>
     * 2. Android Application Record (AAR) for com.leavingcheck.app
     *
     * Capacity-aware Wi-Fi handling:
     * - Stores the full, unmodified home Wi-Fi SSID whenever it fits inside the tag's NDEF limit
     *   (always fits on NTAG215/216, and fits on NTAG213 for typical names + SSIDs).
     * - Never truncates a Wi-Fi SSID (which would break matching); instead cleanly omits only the
     *   Wi-Fi field on tight NTAG213 stickers while keeping home name and item title readable.
     */
    suspend fun writeCheckItemTag(
        tag: Tag,
        itemId: String,
        itemTitle: String,
        homeShareKey: String,
        homeName: String,
        homeWifiSsid: String? = null,
        strings: AppStrings,
        packageName: String = "com.leavingcheck.app"
    ): NfcWriteResult = withContext(Dispatchers.IO) {
        val tagUidHex = NfcTagParser.formatUidHex(tag.id)

        try {
            val ndef = Ndef.get(tag)
            if (ndef != null) {
                var builtMessage: BuiltNdefPayload? = null
                var messageSize = 0
                var maxSize = 0
                var canLock = false
                var ndefTypeRaw: String? = null
                ndef.connect()
                try {
                    if (!ndef.isWritable) {
                        return@withContext NfcWriteResult.Error(strings["nfc.err_read_only"])
                    }
                    maxSize = ndef.maxSize
                    canLock = runCatching { ndef.canMakeReadOnly() }.getOrDefault(false)
                    ndefTypeRaw = runCatching { ndef.type }.getOrNull()
                    val built = buildFittingMessage(
                        itemId = itemId,
                        itemTitle = itemTitle,
                        homeShareKey = homeShareKey,
                        homeName = homeName,
                        homeWifiSsid = homeWifiSsid,
                        packageName = packageName,
                        maxBytes = maxSize
                    )
                    messageSize = built.message.toByteArray().size
                    if (maxSize < messageSize) {
                        return@withContext NfcWriteResult.Error(
                            strings.format(
                                "nfc.err_too_small",
                                "bytes" to messageSize,
                                "maxBytes" to maxSize
                            )
                        )
                    }
                    ndef.writeNdefMessage(built.message)
                    builtMessage = built
                } finally {
                    runCatching { ndef.close() }
                }

                val written = builtMessage!!
                val details = runCatching {
                    NfcTagInspector.buildFromWrittenTag(
                        tag = tag,
                        writtenMessage = written.message,
                        maxBytes = maxSize,
                        isWritable = true,
                        canMakeReadOnly = canLock,
                        ndefTypeRaw = ndefTypeRaw
                    )
                }.getOrNull()

                return@withContext NfcWriteResult.Success(
                    tagUidHex = tagUidHex,
                    byteCount = messageSize,
                    wifiSsidIncluded = written.wifiSsidIncluded,
                    wifiOmittedDueToSpace = written.wifiOmittedDueToSpace,
                    tagDetails = details
                )
            }

            val formatable = NdefFormatable.get(tag)
            if (formatable != null) {
                var builtMessage: BuiltNdefPayload? = null
                var messageSize = 0
                formatable.connect()
                try {
                    val built = buildFittingMessage(
                        itemId = itemId,
                        itemTitle = itemTitle,
                        homeShareKey = homeShareKey,
                        homeName = homeName,
                        homeWifiSsid = homeWifiSsid,
                        packageName = packageName,
                        maxBytes = DEFAULT_NTAG213_MAX_BYTES
                    )
                    formatable.format(built.message)
                    builtMessage = built
                    messageSize = built.message.toByteArray().size
                } finally {
                    runCatching { formatable.close() }
                }

                val written = builtMessage!!
                val details = runCatching {
                    NfcTagInspector.buildFromWrittenTag(
                        tag = tag,
                        writtenMessage = written.message,
                        maxBytes = DEFAULT_NTAG213_MAX_BYTES,
                        isWritable = true,
                        canMakeReadOnly = true,
                        ndefTypeRaw = Ndef.NFC_FORUM_TYPE_2
                    )
                }.getOrNull()

                return@withContext NfcWriteResult.Success(
                    tagUidHex = tagUidHex,
                    byteCount = messageSize,
                    wifiSsidIncluded = written.wifiSsidIncluded,
                    wifiOmittedDueToSpace = written.wifiOmittedDueToSpace,
                    tagDetails = details
                )
            }

            NfcWriteResult.Error(strings["nfc.err_unsupported"])
        } catch (_: TagLostException) {
            NfcWriteResult.Error(strings["nfc.err_tag_lost"])
        } catch (_: FormatException) {
            NfcWriteResult.Error(strings["nfc.err_format"])
        } catch (_: IOException) {
            NfcWriteResult.Error(strings["nfc.err_io"])
        } catch (e: Exception) {
            NfcWriteResult.Error(e.localizedMessage ?: strings["nfc.err_unknown"])
        }
    }

    private fun buildFittingMessage(
        itemId: String,
        itemTitle: String,
        homeShareKey: String,
        homeName: String,
        homeWifiSsid: String?,
        packageName: String,
        maxBytes: Int
    ): BuiltNdefPayload {
        val shortItemId = itemId.replace("-", "").take(6).lowercase()
        val shortHomeKey = homeShareKey.replace("-", "").take(8).lowercase()
        val fullHome = sanitizeField(homeName)
        val fullTitle = sanitizeField(itemTitle)
        // Wi-Fi SSIDs are never truncated; skip if it contains pipe/newline or doesn't fit cleanly
        val cleanWifi = homeWifiSsid
            ?.trim()
            ?.removeSurrounding("\"")
            ?.takeIf { it.isNotEmpty() && !it.contains('|') && !it.contains('\n') }

        if (cleanWifi != null) {
            // 1. Try full home + full title + full Wi-Fi SSID
            val fullWithWifi = createMessage(
                shortItemId, shortHomeKey, fullHome, fullTitle, cleanWifi, packageName
            )
            if (fullWithWifi.toByteArray().size <= maxBytes) {
                return BuiltNdefPayload(
                    message = fullWithWifi,
                    wifiSsidIncluded = cleanWifi,
                    wifiOmittedDueToSpace = false
                )
            }

            // 2. Try gentle trimming only on overly long home (>10) / title (>14) to keep full Wi-Fi
            var trimmedHome = fullHome
            var trimmedTitle = fullTitle
            var candidate = fullWithWifi
            while (candidate.toByteArray().size > maxBytes &&
                (trimmedHome.length > 10 || trimmedTitle.length > 14)
            ) {
                if (trimmedTitle.length >= trimmedHome.length && trimmedTitle.length > 14) {
                    trimmedTitle = trimmedTitle.dropLast(1).trimEnd()
                } else if (trimmedHome.length > 10) {
                    trimmedHome = trimmedHome.dropLast(1).trimEnd()
                } else {
                    break
                }
                candidate = createMessage(
                    shortItemId, shortHomeKey, trimmedHome, trimmedTitle, cleanWifi, packageName
                )
            }
            if (candidate.toByteArray().size <= maxBytes) {
                return BuiltNdefPayload(
                    message = candidate,
                    wifiSsidIncluded = cleanWifi,
                    wifiOmittedDueToSpace = false
                )
            }
        }

        // 3. Omit Wi-Fi cleanly and fit homeName + itemTitle inside maxBytes
        var safeHome = fullHome
        var safeTitle = fullTitle
        var message = createMessage(shortItemId, shortHomeKey, safeHome, safeTitle, "", packageName)
        while (message.toByteArray().size > maxBytes && (safeHome.length > 6 || safeTitle.length > 8)) {
            if (safeTitle.length >= safeHome.length && safeTitle.length > 8) {
                safeTitle = safeTitle.dropLast(1).trimEnd()
            } else if (safeHome.length > 6) {
                safeHome = safeHome.dropLast(1).trimEnd()
            } else {
                break
            }
            message = createMessage(shortItemId, shortHomeKey, safeHome, safeTitle, "", packageName)
        }
        return BuiltNdefPayload(
            message = message,
            wifiSsidIncluded = null,
            wifiOmittedDueToSpace = cleanWifi != null
        )
    }

    private fun sanitizeField(value: String): String =
        value.replace("|", " ").replace("\n", " ").trim()

    private fun createMessage(
        shortItemId: String,
        shortHomeKey: String,
        homeName: String,
        itemTitle: String,
        wifiSsid: String,
        packageName: String
    ): NdefMessage {
        val payload = "3|$shortItemId|$shortHomeKey|$homeName|$itemTitle|$wifiSsid"
        val mimeRecord = NdefRecord.createMime(
            NfcTagParser.LEAVING_CHECK_MIME_TYPE,
            payload.toByteArray(Charsets.UTF_8)
        )
        val aarRecord = NdefRecord.createApplicationRecord(packageName)
        return NdefMessage(arrayOf(mimeRecord, aarRecord))
    }
}
