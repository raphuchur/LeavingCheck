package com.leavingcheck.app.data

import com.leavingcheck.app.i18n.AppStrings
import com.leavingcheck.app.i18n.LANGUAGE_SYSTEM
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.util.Locale
import java.util.UUID

const val BACKUP_FORMAT_ID = "leavingcheck-backup"
const val BACKUP_SCHEMA_VERSION = 1
const val MAX_BACKUP_BYTES = 5 * 1024 * 1024 // 5 MB safety limit

enum class BackupImportMode {
    REPLACE,
    MERGE
}

@Serializable
data class BackupSettingsSnapshot(
    val activeHomeId: String = DEFAULT_HOME_ID,
    val homeWifiResetEnabled: Boolean = true,
    val minAwayMinutesForReset: Int = 10,
    val dailyTimeResetEnabled: Boolean = false,
    val dailyResetTime: String = "04:00",
    val themeMode: String = AppThemeMode.SYSTEM.name,
    val languageCode: String = LANGUAGE_SYSTEM,
    val autoUpdateCheckEnabled: Boolean = true
)

@Serializable
data class LeavingCheckBackup(
    val format: String = BACKUP_FORMAT_ID,
    val schemaVersion: Int = BACKUP_SCHEMA_VERSION,
    val exportedAt: Long = System.currentTimeMillis(),
    val appVersion: String = "",
    val homes: List<HomeProfile> = emptyList(),
    val items: List<CheckItem> = emptyList(),
    val settings: BackupSettingsSnapshot = BackupSettingsSnapshot()
) {
    val summary: BackupSummary
        get() = BackupSummary(
            exportedAt = exportedAt,
            appVersion = appVersion.ifBlank { "1.0" },
            homeCount = homes.size,
            itemCount = items.size,
            nfcTagCount = items.count { !it.nfcTagUid.isNullOrBlank() },
            wifiCount = homes.sumOf { it.wifiSsids.size }
        )
}

data class BackupSummary(
    val exportedAt: Long,
    val appVersion: String,
    val homeCount: Int,
    val itemCount: Int,
    val nfcTagCount: Int,
    val wifiCount: Int
)

data class BackupImportOutcome(
    val mode: BackupImportMode,
    val totalHomes: Int,
    val totalItems: Int,
    val addedHomes: Int,
    val addedItems: Int
)

object BackupCodec {
    private val exportJson = Json {
        prettyPrint = true
        encodeDefaults = true
        ignoreUnknownKeys = true
    }

    private val importJson = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
    }

    fun encode(backup: LeavingCheckBackup): String = exportJson.encodeToString(backup)

    fun decodeAndValidate(rawJson: String, strings: AppStrings): Result<LeavingCheckBackup> {
        if (rawJson.toByteArray(Charsets.UTF_8).size > MAX_BACKUP_BYTES) {
            return Result.failure(IllegalArgumentException(strings["backup.err_too_large"]))
        }

        val parsed = runCatching {
            importJson.decodeFromString<LeavingCheckBackup>(rawJson)
        }.getOrElse {
            return Result.failure(IllegalArgumentException(strings["backup.err_invalid_format"]))
        }

        if (parsed.format != BACKUP_FORMAT_ID) {
            return Result.failure(IllegalArgumentException(strings["backup.err_invalid_format"]))
        }

        if (parsed.schemaVersion > BACKUP_SCHEMA_VERSION) {
            return Result.failure(
                IllegalArgumentException(
                    strings.format(
                        "backup.err_unsupported_version",
                        "version" to parsed.schemaVersion
                    )
                )
            )
        }

        if (parsed.schemaVersion < 1) {
            return Result.failure(IllegalArgumentException(strings["backup.err_invalid_format"]))
        }

        val seenHomeIds = mutableSetOf<String>()
        val homeIdRemap = mutableMapOf<String, String>()
        val sanitizedHomes = mutableListOf<HomeProfile>()

        for (home in parsed.homes) {
            val cleanName = home.name.trim()
            if (cleanName.isEmpty()) continue

            val rawId = home.id.trim().ifEmpty { UUID.randomUUID().toString() }
            val resolvedId = if (seenHomeIds.add(rawId)) {
                rawId
            } else {
                UUID.randomUUID().toString().also { seenHomeIds.add(it) }
            }
            homeIdRemap[home.id] = resolvedId

            val cleanShareKey = if (isLegacySharedHomeKey(home.shareKey)) {
                generateHomeShareKey()
            } else {
                home.shareKey.trim().lowercase(Locale.ROOT)
            }

            val cleanWifis = mutableListOf<String>()
            val seenWifiLower = mutableSetOf<String>()
            for (ssid in home.wifiSsids) {
                val cleaned = ssid.trim().removeSurrounding("\"")
                if (cleaned.isNotEmpty() && !cleaned.equals("<unknown ssid>", ignoreCase = true)) {
                    if (seenWifiLower.add(cleaned.lowercase(Locale.ROOT))) {
                        cleanWifis.add(cleaned)
                    }
                }
            }

            val cleanPrevNames = home.previousNames
                .map { it.trim() }
                .filter { it.isNotEmpty() && it != cleanName }
                .distinct()
                .take(6)

            sanitizedHomes.add(
                HomeProfile(
                    id = resolvedId,
                    shareKey = cleanShareKey,
                    name = cleanName,
                    previousNames = cleanPrevNames,
                    wifiSsids = cleanWifis,
                    wasAwayFromWifi = false,
                    leftWifiTimestamp = null,
                    lastAutoResetTimestamp = null
                )
            )
        }

        if (sanitizedHomes.isEmpty()) {
            return Result.failure(IllegalArgumentException(strings["backup.err_empty_homes"]))
        }

        val fallbackHomeId = sanitizedHomes.first().id
        val validHomeIds = sanitizedHomes.map { it.id }.toSet()
        val seenItemIds = mutableSetOf<String>()
        val sanitizedItems = mutableListOf<CheckItem>()

        for (item in parsed.items) {
            val cleanTitle = item.title.trim()
            if (cleanTitle.isEmpty()) continue

            val mappedHomeId = homeIdRemap[item.homeId]?.takeIf { it in validHomeIds }
                ?: item.homeId.takeIf { it in validHomeIds }
                ?: fallbackHomeId

            val rawItemId = item.id.trim().ifEmpty { UUID.randomUUID().toString() }
            val resolvedItemId = if (seenItemIds.add(rawItemId)) {
                rawItemId
            } else {
                UUID.randomUUID().toString().also { seenItemIds.add(it) }
            }

            val cleanPrevTitles = item.previousTitles
                .map { it.trim() }
                .filter { it.isNotEmpty() && it != cleanTitle }
                .distinct()
                .take(6)

            val cleanUid = item.nfcTagUid?.trim()?.uppercase(Locale.ROOT)?.takeIf { it.isNotEmpty() }

            sanitizedItems.add(
                CheckItem(
                    id = resolvedItemId,
                    homeId = mappedHomeId,
                    title = cleanTitle,
                    previousTitles = cleanPrevTitles,
                    nfcTagUid = cleanUid,
                    needsTagRewrite = item.needsTagRewrite && cleanUid != null,
                    tagWifiOmittedForSpace = item.tagWifiOmittedForSpace && cleanUid != null,
                    tagDetails = if (cleanUid != null) item.tagDetails else null,
                    isChecked = item.isChecked,
                    lastCheckedTimestamp = item.lastCheckedTimestamp
                )
            )
        }

        val resolvedActiveHomeId = homeIdRemap[parsed.settings.activeHomeId]
            ?.takeIf { it in validHomeIds }
            ?: parsed.settings.activeHomeId.takeIf { it in validHomeIds }
            ?: fallbackHomeId

        val cleanSettings = parsed.settings.copy(
            activeHomeId = resolvedActiveHomeId,
            minAwayMinutesForReset = parsed.settings.minAwayMinutesForReset.coerceAtLeast(0),
            themeMode = parseThemeMode(parsed.settings.themeMode).name,
            languageCode = parsed.settings.languageCode.trim().lowercase(Locale.ROOT).ifBlank { LANGUAGE_SYSTEM }
        )

        return Result.success(
            parsed.copy(
                homes = sanitizedHomes,
                items = sanitizedItems,
                settings = cleanSettings
            )
        )
    }

    fun parseThemeMode(raw: String?): AppThemeMode {
        val normalized = raw?.trim()?.uppercase(Locale.ROOT) ?: return AppThemeMode.SYSTEM
        return runCatching { AppThemeMode.valueOf(normalized) }.getOrDefault(AppThemeMode.SYSTEM)
    }
}
