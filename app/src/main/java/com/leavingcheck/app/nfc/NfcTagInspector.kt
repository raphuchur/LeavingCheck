package com.leavingcheck.app.nfc

import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.Tag
import android.nfc.tech.IsoDep
import android.nfc.tech.MifareClassic
import android.nfc.tech.MifareUltralight
import android.nfc.tech.Ndef
import android.nfc.tech.NdefFormatable
import android.nfc.tech.NfcA
import android.nfc.tech.NfcB
import android.nfc.tech.NfcF
import android.nfc.tech.NfcV
import com.leavingcheck.app.data.NfcRecordInfo
import com.leavingcheck.app.data.NfcTagDetails
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.nio.charset.Charset

/**
 * Hardware-level NFC tag inspector running strictly on [Dispatchers.IO].
 * Reads chip model (via NXP GET_VERSION with safe fallbacks), manufacturer (ISO/IEC 7816-6),
 * UID, ATQA/SAK/transceive specs, NDEF storage capacity/usage, write protection,
 * LeavingCheck payload fields, and all NDEF records including raw hex & UTF-8 previews.
 */
object NfcTagInspector {

    private const val MAX_RAW_HEX_BYTES = 64
    private const val MAX_RAW_UTF8_CHARS = 140

    private val URI_PREFIX_MAP = arrayOf(
        "",
        "http://www.",
        "https://www.",
        "http://",
        "https://",
        "tel:",
        "mailto:",
        "ftp://anonymous:anonymous@",
        "ftp://ftp.",
        "ftps://",
        "sftp://",
        "smb://",
        "nfs://",
        "ftp://",
        "dav://",
        "news:",
        "telnet://",
        "imap:",
        "rtsp://",
        "urn:",
        "pop:",
        "sip:",
        "sips:",
        "tftp:",
        "btspp://",
        "btl2cap://",
        "btgoep://",
        "tcpobex://",
        "irdaobex://",
        "file://",
        "urn:epc:id:",
        "urn:epc:tag:",
        "urn:epc:pat:",
        "urn:epc:raw:",
        "urn:epc:",
        "urn:nfc:"
    )

    suspend fun inspectTag(
        tag: Tag,
        cachedMessageHint: NdefMessage? = null
    ): NfcTagDetails = withContext(Dispatchers.IO) {
        val uidBytes = tag.id ?: ByteArray(0)
        val uidHex = NfcTagParser.formatUidHex(uidBytes)
        val technologies = tag.techList.map { it.substringAfterLast('.') }.distinct()

        var ndefMessage: NdefMessage? = cachedMessageHint
        var maxBytes = 0
        var isWritable = false
        var canMakeReadOnly = false
        var isNdefFormatted = false
        var ndefTypeRaw: String? = null

        val ndef = runCatching { Ndef.get(tag) }.getOrNull()
        if (ndef != null) {
            isNdefFormatted = true
            maxBytes = runCatching { ndef.maxSize }.getOrDefault(0).coerceAtLeast(0)
            isWritable = runCatching { ndef.isWritable }.getOrDefault(false)
            canMakeReadOnly = runCatching { ndef.canMakeReadOnly() }.getOrDefault(false)
            ndefTypeRaw = runCatching { ndef.type }.getOrNull()
            if (ndefMessage == null) {
                ndefMessage = runCatching { ndef.cachedNdefMessage }.getOrNull()
            }
            if (ndefMessage == null) {
                runCatching {
                    ndef.connect()
                    try {
                        ndefMessage = ndef.ndefMessage ?: ndef.cachedNdefMessage
                    } finally {
                        runCatching { ndef.close() }
                    }
                }
            }
        } else {
            val formatable = runCatching { NdefFormatable.get(tag) }.getOrNull()
            isNdefFormatted = false
            isWritable = formatable != null
        }

        val rfInfo = readRfParametersAndNxpVersion(tag, uidBytes)
        val resolvedMaxBytes = if (maxBytes > 0) maxBytes else (rfInfo.estimatedMaxNdefBytes ?: 0)
        val nfcForumType = formatNdefForumType(ndefTypeRaw, technologies)
        val chipModel = detectChipModel(
            tag = tag,
            technologies = technologies,
            maxBytes = resolvedMaxBytes,
            nxpVersion = rfInfo.nxpVersionBytes,
            sakByte = rfInfo.sakByte
        )

        buildDetailsObject(
            uidBytes = uidBytes,
            uidHex = uidHex,
            technologies = technologies,
            chipModel = chipModel,
            nfcForumType = nfcForumType,
            ndefMessage = ndefMessage,
            maxBytes = resolvedMaxBytes,
            isWritable = isWritable,
            canMakeReadOnly = canMakeReadOnly,
            isNdefFormatted = isNdefFormatted,
            atqaHex = rfInfo.atqaHex,
            sakHex = rfInfo.sakHex,
            maxTransceiveLength = rfInfo.maxTransceiveLength
        )
    }

    /**
     * Captures full [NfcTagDetails] right after [NfcTagWriter] finishes writing an NDEF message
     * (after Ndef/NdefFormatable has already been closed) without ever throwing on RF hiccups.
     */
    fun buildFromWrittenTag(
        tag: Tag,
        writtenMessage: NdefMessage,
        maxBytes: Int,
        isWritable: Boolean,
        canMakeReadOnly: Boolean,
        ndefTypeRaw: String? = null
    ): NfcTagDetails {
        val uidBytes = tag.id ?: ByteArray(0)
        val uidHex = NfcTagParser.formatUidHex(uidBytes)
        val technologies = tag.techList.map { it.substringAfterLast('.') }.distinct()
        val rfInfo = runCatching { readRfParametersAndNxpVersion(tag, uidBytes) }.getOrNull()
        val resolvedMaxBytes = if (maxBytes > 0) maxBytes else (rfInfo?.estimatedMaxNdefBytes ?: 0)
        val nfcForumType = formatNdefForumType(ndefTypeRaw, technologies)
        val chipModel = detectChipModel(
            tag = tag,
            technologies = technologies,
            maxBytes = resolvedMaxBytes,
            nxpVersion = rfInfo?.nxpVersionBytes,
            sakByte = rfInfo?.sakByte
        )

        return buildDetailsObject(
            uidBytes = uidBytes,
            uidHex = uidHex,
            technologies = technologies,
            chipModel = chipModel,
            nfcForumType = nfcForumType,
            ndefMessage = writtenMessage,
            maxBytes = resolvedMaxBytes,
            isWritable = isWritable,
            canMakeReadOnly = canMakeReadOnly,
            isNdefFormatted = true,
            atqaHex = rfInfo?.atqaHex,
            sakHex = rfInfo?.sakHex,
            maxTransceiveLength = rfInfo?.maxTransceiveLength
        )
    }

    private fun buildDetailsObject(
        uidBytes: ByteArray,
        uidHex: String?,
        technologies: List<String>,
        chipModel: String?,
        nfcForumType: String?,
        ndefMessage: NdefMessage?,
        maxBytes: Int,
        isWritable: Boolean,
        canMakeReadOnly: Boolean,
        isNdefFormatted: Boolean,
        atqaHex: String?,
        sakHex: String?,
        maxTransceiveLength: Int?
    ): NfcTagDetails {
        val usedBytes = runCatching { ndefMessage?.toByteArray()?.size ?: 0 }.getOrDefault(0)
        val rawRecords = ndefMessage?.records?.toList().orEmpty()
        val decodedRecords = rawRecords.mapIndexed { idx, record -> decodeRecord(idx + 1, record) }

        var leavingCheckPayload: LeavingCheckNfcPayload? = null
        var aarPackageName: String? = null

        for (record in rawRecords) {
            val typeStr = runCatching { String(record.type, Charsets.UTF_8) }.getOrDefault("")
            if (record.tnf == NdefRecord.TNF_EXTERNAL_TYPE && typeStr == "android.com:pkg") {
                aarPackageName = runCatching { String(record.payload, Charsets.UTF_8).trim() }
                    .getOrNull()
                    ?.takeIf { it.isNotEmpty() }
            }
            if (leavingCheckPayload == null) {
                val isLeavingCheckMime =
                    record.toMimeType()?.trim()
                        ?.equals(NfcTagParser.LEAVING_CHECK_MIME_TYPE, ignoreCase = true) == true ||
                        (record.tnf == NdefRecord.TNF_MIME_MEDIA &&
                            typeStr.trim()
                                .equals(NfcTagParser.LEAVING_CHECK_MIME_TYPE, ignoreCase = true))
                if (isLeavingCheckMime) {
                    val rawPayload = String(record.payload, Charsets.UTF_8)
                    leavingCheckPayload = NfcTagParser.parsePayloadString(rawPayload)
                }
            }
        }

        return NfcTagDetails(
            uidHex = uidHex,
            uidByteLength = uidBytes.size,
            manufacturer = resolveManufacturer(uidBytes),
            chipModel = chipModel,
            nfcForumType = nfcForumType,
            usedBytes = usedBytes,
            maxBytes = maxBytes,
            isWritable = isWritable,
            canMakeReadOnly = canMakeReadOnly,
            isNdefFormatted = isNdefFormatted,
            technologies = technologies,
            atqaHex = atqaHex,
            sakHex = sakHex,
            maxTransceiveLength = maxTransceiveLength,
            ndefRecordCount = decodedRecords.size,
            records = decodedRecords,
            leavingCheckFormatVersion = leavingCheckPayload?.version,
            leavingCheckItemIdPrefix = leavingCheckPayload?.itemIdOrPrefix,
            leavingCheckHomeKey = leavingCheckPayload?.homeShareKey,
            leavingCheckHomeName = leavingCheckPayload?.homeName,
            leavingCheckItemTitle = leavingCheckPayload?.itemTitle,
            leavingCheckWifiSsid = leavingCheckPayload?.wifiSsid,
            aarPackageName = aarPackageName,
            inspectedAtEpochMillis = System.currentTimeMillis()
        )
    }

    private data class RfProbeResult(
        val atqaHex: String? = null,
        val sakHex: String? = null,
        val sakByte: Int? = null,
        val maxTransceiveLength: Int? = null,
        val nxpVersionBytes: ByteArray? = null,
        val estimatedMaxNdefBytes: Int? = null
    )

    private fun readRfParametersAndNxpVersion(tag: Tag, uidBytes: ByteArray): RfProbeResult {
        val nfcA = runCatching { NfcA.get(tag) }.getOrNull()
        if (nfcA != null) {
            val atqaBytes = runCatching { nfcA.atqa }.getOrNull()
            val atqaHex = atqaBytes?.takeIf { it.isNotEmpty() }?.joinToString(" ") { b ->
                "0x%02X".format(b.toInt() and 0xFF)
            }
            val sakInt = runCatching { nfcA.sak.toInt() and 0xFF }.getOrNull()
            val sakHex = sakInt?.let { "0x%02X".format(it) }
            val maxTransceive = runCatching { nfcA.maxTransceiveLength }.getOrNull()?.takeIf { it > 0 }

            // Safe GET_VERSION (0x60) probe only for NXP Type 2 (SAK == 0x00, 7-byte NXP UID 0x04)
            var nxpVersion: ByteArray? = null
            var estNdefBytes: Int? = null
            val looksLikeNxpType2 = sakInt == 0x00 &&
                uidBytes.size >= 7 &&
                (uidBytes[0].toInt() and 0xFF) == 0x04

            if (looksLikeNxpType2) {
                runCatching {
                    nfcA.timeout = 250
                    nfcA.connect()
                    try {
                        val response = nfcA.transceive(byteArrayOf(0x60))
                        if (response != null && response.size >= 8) {
                            nxpVersion = response
                            estNdefBytes = estimateNdefSizeFromNxpVersion(response)
                        }
                    } finally {
                        runCatching { nfcA.close() }
                    }
                }
            }

            return RfProbeResult(
                atqaHex = atqaHex,
                sakHex = sakHex,
                sakByte = sakInt,
                maxTransceiveLength = maxTransceive,
                nxpVersionBytes = nxpVersion,
                estimatedMaxNdefBytes = estNdefBytes
            )
        }

        val isoDep = runCatching { IsoDep.get(tag) }.getOrNull()
        if (isoDep != null) {
            return RfProbeResult(
                maxTransceiveLength = runCatching { isoDep.maxTransceiveLength }.getOrNull()?.takeIf { it > 0 }
            )
        }

        val nfcV = runCatching { NfcV.get(tag) }.getOrNull()
        if (nfcV != null) {
            return RfProbeResult(
                maxTransceiveLength = runCatching { nfcV.maxTransceiveLength }.getOrNull()?.takeIf { it > 0 }
            )
        }

        val nfcB = runCatching { NfcB.get(tag) }.getOrNull()
        if (nfcB != null) {
            return RfProbeResult(
                maxTransceiveLength = runCatching { nfcB.maxTransceiveLength }.getOrNull()?.takeIf { it > 0 }
            )
        }

        val nfcF = runCatching { NfcF.get(tag) }.getOrNull()
        if (nfcF != null) {
            return RfProbeResult(
                maxTransceiveLength = runCatching { nfcF.maxTransceiveLength }.getOrNull()?.takeIf { it > 0 }
            )
        }

        return RfProbeResult()
    }

    private fun estimateNdefSizeFromNxpVersion(version: ByteArray): Int? {
        if (version.size < 7) return null
        val productType = version[2].toInt() and 0xFF
        val storageSize = version[6].toInt() and 0xFF
        return when (productType) {
            0x04 -> when (storageSize) {
                0x0B -> 48    // NTAG210
                0x0E -> 128   // NTAG212
                0x0F -> 137   // NTAG213
                0x11 -> 492   // NTAG215
                0x13 -> 868   // NTAG216
                else -> null
            }
            0x03 -> when (storageSize) {
                0x0B -> 48    // Ultralight EV1 MF0UL11
                0x0E -> 128   // Ultralight EV1 MF0UL21
                else -> null
            }
            else -> null
        }
    }

    private fun detectChipModel(
        tag: Tag,
        technologies: List<String>,
        maxBytes: Int,
        nxpVersion: ByteArray?,
        sakByte: Int?
    ): String {
        // 1. Exact NXP GET_VERSION decoding (8-byte response)
        if (nxpVersion != null && nxpVersion.size >= 7) {
            val vendor = nxpVersion[1].toInt() and 0xFF
            val productType = nxpVersion[2].toInt() and 0xFF
            val productSubtype = nxpVersion[3].toInt() and 0xFF
            val storageSize = nxpVersion[6].toInt() and 0xFF

            if (vendor == 0x04) {
                val exact = when (productType) {
                    0x04 -> when (storageSize) {
                        0x0B -> "NTAG210"
                        0x0E -> "NTAG212"
                        0x0F -> if (productSubtype == 0x01) "NTAG213F" else "NTAG213"
                        0x11 -> "NTAG215"
                        0x13 -> if (productSubtype == 0x01) "NTAG216F" else "NTAG216"
                        else -> "NXP NTAG (0x%02X)".format(storageSize)
                    }
                    0x03 -> when (storageSize) {
                        0x0B -> "MIFARE Ultralight EV1 (48 B)"
                        0x0E -> "MIFARE Ultralight EV1 (128 B)"
                        else -> "MIFARE Ultralight EV1"
                    }
                    0x05 -> "NTAG I²C"
                    else -> null
                }
                if (exact != null) return exact
            }
        }

        // 2. MIFARE Classic detection
        val mifareClassic = runCatching { MifareClassic.get(tag) }.getOrNull()
        if (mifareClassic != null) {
            val sizeLabel = when (runCatching { mifareClassic.size }.getOrDefault(0)) {
                MifareClassic.SIZE_MINI -> "Mini"
                MifareClassic.SIZE_1K -> "1K"
                MifareClassic.SIZE_2K -> "2K"
                MifareClassic.SIZE_4K -> "4K"
                else -> ""
            }
            val prefix = when (runCatching { mifareClassic.type }.getOrDefault(MifareClassic.TYPE_CLASSIC)) {
                MifareClassic.TYPE_PLUS -> "MIFARE Plus"
                MifareClassic.TYPE_PRO -> "MIFARE Pro"
                else -> "MIFARE Classic"
            }
            return listOf(prefix, sizeLabel).filter { it.isNotEmpty() }.joinToString(" ")
        }

        // 3. MIFARE Ultralight / NTAG heuristic by NDEF capacity
        val ultralight = runCatching { MifareUltralight.get(tag) }.getOrNull()
        if (ultralight != null) {
            when (maxBytes) {
                in 130..150 -> return "NTAG213"
                in 480..512 -> return "NTAG215"
                in 850..900 -> return "NTAG216"
            }
            return when (runCatching { ultralight.type }.getOrDefault(MifareUltralight.TYPE_UNKNOWN)) {
                MifareUltralight.TYPE_ULTRALIGHT_C -> "MIFARE Ultralight C"
                MifareUltralight.TYPE_ULTRALIGHT -> "MIFARE Ultralight / NTAG"
                else -> "NFC Type 2 (Ultralight)"
            }
        }

        // 4. Other ISO technologies
        return when {
            "IsoDep" in technologies -> {
                if (sakByte == 0x20) "ISO-DEP / MIFARE DESFire" else "ISO-DEP (ISO 14443-4)"
            }
            "NfcV" in technologies -> "ISO 15693 (NFC-V)"
            "NfcF" in technologies -> "FeliCa (NFC-F)"
            "NfcB" in technologies -> "ISO 14443-3B (NFC-B)"
            "NfcA" in technologies -> "ISO 14443-3A (NFC-A)"
            else -> technologies.firstOrNull() ?: "NFC Tag"
        }
    }

    private fun resolveManufacturer(uidBytes: ByteArray): String? {
        if (uidBytes.isEmpty()) return null
        val firstByte = uidBytes[0].toInt() and 0xFF
        if (uidBytes.size == 4 && firstByte == 0x08) {
            return "Random UID (ISO 14443-3A)"
        }
        return when (firstByte) {
            0x01 -> "Motorola"
            0x02 -> "STMicroelectronics"
            0x03 -> "Hitachi"
            0x04 -> "NXP Semiconductors"
            0x05 -> "Infineon Technologies"
            0x06 -> "Cylink"
            0x07 -> "Texas Instruments"
            0x08 -> "Fujitsu"
            0x09 -> "Matsushita / Panasonic"
            0x0A -> "NEC"
            0x0B -> "Oki Electric"
            0x0C -> "Toshiba"
            0x0D -> "Mitsubishi Electric"
            0x0E -> "Samsung Electronics"
            0x0F -> "Hynix"
            0x10 -> "LG Semiconductors"
            0x16 -> "EM Microelectronic"
            0x1D -> "Fudan Microelectronics"
            0x2B -> "Maxim Integrated"
            0x33 -> "Sony"
            0x44 -> "Gentag"
            0x53 -> "Broadcom"
            0x7A -> "ams AG"
            else -> null
        }
    }

    private fun formatNdefForumType(rawType: String?, technologies: List<String>): String? {
        return when (rawType) {
            Ndef.NFC_FORUM_TYPE_1 -> "NFC Forum Type 1"
            Ndef.NFC_FORUM_TYPE_2 -> "NFC Forum Type 2"
            Ndef.NFC_FORUM_TYPE_3 -> "NFC Forum Type 3"
            Ndef.NFC_FORUM_TYPE_4 -> "NFC Forum Type 4"
            Ndef.MIFARE_CLASSIC -> "MIFARE Classic"
            "org.nfcforum.ndef.type5" -> "NFC Forum Type 5"
            else -> when {
                !rawType.isNullOrBlank() -> rawType
                "NfcV" in technologies -> "NFC Forum Type 5 (ISO 15693)"
                "IsoDep" in technologies -> "NFC Forum Type 4 (ISO-DEP)"
                "NfcF" in technologies -> "NFC Forum Type 3 (FeliCa)"
                "MifareUltralight" in technologies -> "NFC Forum Type 2"
                else -> null
            }
        }
    }

    private fun decodeRecord(index: Int, record: NdefRecord): NfcRecordInfo {
        val tnfLabel = when (record.tnf) {
            NdefRecord.TNF_EMPTY -> "Empty"
            NdefRecord.TNF_WELL_KNOWN -> "Well-Known"
            NdefRecord.TNF_MIME_MEDIA -> "MIME Media"
            NdefRecord.TNF_ABSOLUTE_URI -> "Absolute URI"
            NdefRecord.TNF_EXTERNAL_TYPE -> "External"
            NdefRecord.TNF_UNKNOWN -> "Unknown"
            NdefRecord.TNF_UNCHANGED -> "Unchanged"
            else -> "TNF ${record.tnf}"
        }

        val typeStr = runCatching { String(record.type, Charsets.UTF_8) }.getOrDefault("")
        val typeLabel = when {
            record.tnf == NdefRecord.TNF_WELL_KNOWN && record.type.contentEquals(NdefRecord.RTD_URI) -> "URI (U)"
            record.tnf == NdefRecord.TNF_WELL_KNOWN && record.type.contentEquals(NdefRecord.RTD_TEXT) -> "Text (T)"
            typeStr == "android.com:pkg" -> "Android App Record (AAR)"
            typeStr.isNotBlank() -> typeStr
            else -> tnfLabel
        }

        val payload = record.payload ?: ByteArray(0)
        val decodedValue = when {
            record.tnf == NdefRecord.TNF_EMPTY -> "(empty)"
            record.tnf == NdefRecord.TNF_WELL_KNOWN && record.type.contentEquals(NdefRecord.RTD_URI) -> {
                decodeUriPayload(payload)
            }
            record.tnf == NdefRecord.TNF_WELL_KNOWN && record.type.contentEquals(NdefRecord.RTD_TEXT) -> {
                decodeTextPayload(payload)
            }
            record.tnf == NdefRecord.TNF_ABSOLUTE_URI -> {
                typeStr.ifBlank { String(payload, Charsets.UTF_8) }
            }
            else -> {
                toPrintableUtf8(payload)
            }
        }

        val recordBytes = runCatching { NdefMessage(arrayOf(record)).toByteArray().size }
            .getOrDefault(payload.size + record.type.size)

        return NfcRecordInfo(
            index = index,
            tnfLabel = tnfLabel,
            typeLabel = typeLabel,
            byteSize = recordBytes,
            decodedValue = decodedValue,
            rawHexPreview = formatHexPreview(payload),
            rawUtf8Preview = toPrintableUtf8(payload).take(MAX_RAW_UTF8_CHARS)
        )
    }

    private fun decodeUriPayload(payload: ByteArray): String {
        if (payload.isEmpty()) return ""
        val prefixCode = payload[0].toInt() and 0xFF
        val prefix = URI_PREFIX_MAP.getOrElse(prefixCode) { "" }
        val rest = String(payload, 1, payload.size - 1, Charsets.UTF_8)
        return prefix + rest
    }

    private fun decodeTextPayload(payload: ByteArray): String {
        if (payload.isEmpty()) return ""
        val status = payload[0].toInt() and 0xFF
        val isUtf16 = (status and 0x80) != 0
        val langLen = status and 0x3F
        if (1 + langLen > payload.size) return toPrintableUtf8(payload)
        val lang = String(payload, 1, langLen, Charsets.US_ASCII)
        val charset: Charset = if (isUtf16) Charsets.UTF_16 else Charsets.UTF_8
        val text = String(payload, 1 + langLen, payload.size - 1 - langLen, charset)
        return if (lang.isNotBlank()) "[$lang] $text" else text
    }

    private fun formatHexPreview(bytes: ByteArray): String {
        if (bytes.isEmpty()) return "—"
        val slice = bytes.take(MAX_RAW_HEX_BYTES)
        val hex = slice.joinToString(" ") { b -> "%02X".format(b.toInt() and 0xFF) }
        return if (bytes.size > MAX_RAW_HEX_BYTES) "$hex … (+${bytes.size - MAX_RAW_HEX_BYTES} B)" else hex
    }

    private fun toPrintableUtf8(bytes: ByteArray): String {
        if (bytes.isEmpty()) return "—"
        val raw = runCatching { String(bytes, Charsets.UTF_8) }.getOrDefault("")
        val cleaned = buildString(raw.length) {
            for (ch in raw) {
                when {
                    ch == '\n' || ch == '\r' || ch == '\t' -> append(' ')
                    ch.code in 32..126 || ch.code >= 160 -> append(ch)
                    else -> append('·')
                }
            }
        }.trim()
        return cleaned.ifEmpty { "—" }
    }
}
