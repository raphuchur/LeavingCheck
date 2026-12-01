package com.leavingcheck.app.i18n

import android.content.Context
import android.os.Build
import androidx.compose.runtime.staticCompositionLocalOf
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.text.DateFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

const val LANGUAGE_SYSTEM = "system"
const val FALLBACK_LANGUAGE_CODE = "en"

@Serializable
data class LocaleMeta(
    val code: String,
    val nativeName: String,
    val englishName: String = nativeName,
    val dateLocale: String = code
)

@Serializable
private data class LocaleFileDto(
    @SerialName("_meta") val meta: LocaleMeta,
    val strings: Map<String, String> = emptyMap()
)

data class LanguageOption(
    val code: String,
    val nativeName: String,
    val englishName: String,
    val dateLocale: String
)

class AppStrings(
    val languageCode: String,
    val locale: Locale,
    private val activeStrings: Map<String, String>,
    private val fallbackStrings: Map<String, String>
) {
    operator fun get(key: String): String {
        return activeStrings[key] ?: fallbackStrings[key] ?: key
    }

    fun format(key: String, vararg args: Pair<String, Any?>): String {
        var text = get(key)
        for ((placeholder, value) in args) {
            text = text.replace("{$placeholder}", value?.toString().orEmpty())
        }
        return text
    }

    fun formatRelativeTimestamp(timestamp: Long?, now: Long = System.currentTimeMillis()): String {
        if (timestamp == null) return get("time.never")

        val diffMinutes = ((now - timestamp).coerceAtLeast(0L)) / 60_000L
        if (diffMinutes < 1) return get("time.just_now")
        if (diffMinutes < 60) return format("time.minutes_ago", "minutes" to diffMinutes)

        return formatShortDateOrToday(timestamp, now, includeYear = true)
    }

    fun formatWidgetTimestamp(timestamp: Long?, now: Long = System.currentTimeMillis()): String {
        if (timestamp == null) return get("time.never")
        return formatShortDateOrToday(timestamp, now, includeYear = false)
    }

    fun formatUpdateCheckTimestamp(timestamp: Long): String {
        val pattern = if (locale.language.equals("de", ignoreCase = true)) {
            "dd.MM., HH:mm"
        } else {
            "MMM d, HH:mm"
        }
        val formatted = SimpleDateFormat(pattern, locale).format(Date(timestamp))
        val timeText = if (locale.language.equals("de", ignoreCase = true)) {
            "$formatted Uhr"
        } else {
            formatted
        }
        return format("settings.updates_last_checked", "time" to timeText)
    }

    fun formatBytesMb(bytes: Long): String {
        if (bytes <= 0L) return "0 MB"
        val mb = bytes / (1024.0 * 1024.0)
        return String.format(locale, "%.1f MB", mb)
    }

    private fun formatShortDateOrToday(timestamp: Long, now: Long, includeYear: Boolean): String {
        val targetCal = Calendar.getInstance().apply { timeInMillis = timestamp }
        val todayCal = Calendar.getInstance().apply { timeInMillis = now }
        val timeStr = SimpleDateFormat("HH:mm", locale).format(Date(timestamp))

        val isToday = targetCal.get(Calendar.YEAR) == todayCal.get(Calendar.YEAR) &&
            targetCal.get(Calendar.DAY_OF_YEAR) == todayCal.get(Calendar.DAY_OF_YEAR)
        if (isToday) return format("time.today", "time" to timeStr)

        val yesterdayCal = Calendar.getInstance().apply {
            timeInMillis = now
            add(Calendar.DAY_OF_YEAR, -1)
        }
        val isYesterday = targetCal.get(Calendar.YEAR) == yesterdayCal.get(Calendar.YEAR) &&
            targetCal.get(Calendar.DAY_OF_YEAR) == yesterdayCal.get(Calendar.DAY_OF_YEAR)
        if (isYesterday) return format("time.yesterday", "time" to timeStr)

        val dateStr = if (locale.language.equals("de", ignoreCase = true)) {
            val pattern = if (includeYear) "dd.MM.yyyy" else "dd.MM."
            SimpleDateFormat(pattern, locale).format(Date(timestamp))
        } else {
            val style = if (includeYear) DateFormat.MEDIUM else DateFormat.SHORT
            DateFormat.getDateInstance(style, locale).format(Date(timestamp))
        }
        return format("time.date_time", "date" to dateStr, "time" to timeStr)
    }

    companion object {
        val Empty = AppStrings(
            languageCode = FALLBACK_LANGUAGE_CODE,
            locale = Locale.US,
            activeStrings = emptyMap(),
            fallbackStrings = emptyMap()
        )
    }
}

val LocalAppStrings = staticCompositionLocalOf<AppStrings> { AppStrings.Empty }

/**
 * Lädt alle JSON-Sprachdateien aus dem gemeinsamen Ordner `locales/` (als Android-Assets eingebunden).
 * Community-Beiträge (z. B. `fr.json`) werden beim Start automatisch erkannt und im Einstellungsmenü angezeigt.
 * Fehlende Schlüssel oder nicht unterstützte Gerätesprachen fallen automatisch auf Englisch (`en.json`) zurück.
 */
class LocalizationManager(private val context: Context) {

    private val json = Json { ignoreUnknownKeys = true }

    private val packsByCode: Map<String, LocaleFileDto> by lazy {
        loadAllLocalePacks()
    }

    val availableLanguages: List<LanguageOption> by lazy {
        packsByCode.values
            .map { dto ->
                LanguageOption(
                    code = dto.meta.code.lowercase(Locale.ROOT),
                    nativeName = dto.meta.nativeName,
                    englishName = dto.meta.englishName,
                    dateLocale = dto.meta.dateLocale
                )
            }
            .sortedWith(
                compareBy<LanguageOption> { it.code != FALLBACK_LANGUAGE_CODE }
                    .thenBy { it.nativeName.lowercase(Locale.ROOT) }
            )
    }

    fun resolveLanguageCode(preferredCode: String?): String {
        val normalized = preferredCode?.trim()?.lowercase(Locale.ROOT).orEmpty()
        if (normalized.isNotEmpty() && normalized != LANGUAGE_SYSTEM && packsByCode.containsKey(normalized)) {
            return normalized
        }
        return resolveSystemLanguageCode()
    }

    fun resolveSystemLanguageCode(): String {
        val deviceLocale = getDeviceLocale()
        val fullTag = deviceLocale.toLanguageTag().lowercase(Locale.ROOT)
        if (packsByCode.containsKey(fullTag)) return fullTag

        val baseLang = deviceLocale.language.lowercase(Locale.ROOT)
        if (packsByCode.containsKey(baseLang)) return baseLang

        return FALLBACK_LANGUAGE_CODE
    }

    fun getSystemLanguageDisplayName(): String {
        val resolvedCode = resolveSystemLanguageCode()
        return packsByCode[resolvedCode]?.meta?.nativeName ?: "English"
    }

    fun getStrings(preferredCode: String?): AppStrings {
        val resolvedCode = resolveLanguageCode(preferredCode)
        val fallbackPack = packsByCode[FALLBACK_LANGUAGE_CODE]
        val activePack = packsByCode[resolvedCode] ?: fallbackPack
        val localeTag = activePack?.meta?.dateLocale ?: resolvedCode
        val javaLocale = runCatching { Locale.forLanguageTag(localeTag) }
            .getOrDefault(Locale.US)
            .takeIf { it.language.isNotBlank() } ?: Locale.US

        return AppStrings(
            languageCode = resolvedCode,
            locale = javaLocale,
            activeStrings = activePack?.strings.orEmpty(),
            fallbackStrings = fallbackPack?.strings.orEmpty()
        )
    }

    private fun getDeviceLocale(): Locale {
        val config = context.resources.configuration
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            config.locales.takeIf { !it.isEmpty }?.get(0) ?: Locale.getDefault()
        } else {
            @Suppress("DEPRECATION")
            config.locale ?: Locale.getDefault()
        }
    }

    private fun loadAllLocalePacks(): Map<String, LocaleFileDto> {
        val result = linkedMapOf<String, LocaleFileDto>()
        val assetManager = context.assets

        // Unterstützt sowohl direkten `locales/`-Asset-Import (root) als auch `assets/locales/`
        val candidates = buildList {
            runCatching { assetManager.list("locales") }.getOrNull().orEmpty()
                .filter { it.endsWith(".json", ignoreCase = true) }
                .forEach { add("locales/$it") }
            runCatching { assetManager.list("") }.getOrNull().orEmpty()
                .filter { it.endsWith(".json", ignoreCase = true) }
                .forEach { add(it) }
        }

        for (assetPath in candidates) {
            val parsed = runCatching {
                assetManager.open(assetPath).bufferedReader(Charsets.UTF_8).use { reader ->
                    json.decodeFromString<LocaleFileDto>(reader.readText())
                }
            }.getOrNull() ?: continue

            val code = parsed.meta.code.trim().lowercase(Locale.ROOT)
            if (code.isNotEmpty()) {
                result.putIfAbsent(code, parsed)
            }
        }
        return result
    }
}
