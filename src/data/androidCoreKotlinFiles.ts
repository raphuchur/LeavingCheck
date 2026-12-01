import { AndroidProjectFile } from '../types/leavingCheck';

export const ANDROID_CORE_KOTLIN_FILES: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/CheckItem.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Serialisierbares Datenmodell für Checklisten-Einträge inkl. NFC-UID und Zeitstempel',
    content: `package com.leavingcheck.app.data

import kotlinx.serialization.Serializable
import java.util.UUID

@Serializable
data class CheckItem(
    val id: String = UUID.randomUUID().toString(),
    val title: String,
    val nfcTagUid: String? = null,
    val isChecked: Boolean = false,
    val lastCheckedTimestamp: Long? = null
)
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/AppSettingsState.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Persistente Einstellungen für Heim-WLAN-Rückkehr mit 10-Min-Karenzzeit, Uhrzeit-Reset & Dark Mode',
    content: `package com.leavingcheck.app.data

import kotlinx.serialization.Serializable

@Serializable
enum class AppThemeMode {
    SYSTEM,
    LIGHT,
    DARK
}

@Serializable
data class AppSettingsState(
    val homeWifiSsid: String? = null,
    val homeWifiResetEnabled: Boolean = true,
    val minAwayMinutesForReset: Int = 10,
    val wasAwayFromHomeWifi: Boolean = false,
    val leftHomeWifiTimestamp: Long? = null,
    val dailyTimeResetEnabled: Boolean = false,
    val dailyResetTime: String = "04:00",
    val lastDailyResetDate: String? = null,
    val lastAutoResetTimestamp: Long? = null,
    val themeMode: AppThemeMode = AppThemeMode.SYSTEM
)
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/LeavingCheckRepository.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'DataStore-Persistenz mit Heim-WLAN-Rückkehr-Karenzzeit, Uhrzeit-Reset und automatischer Widget-Aktualisierung',
    content: `package com.leavingcheck.app.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.leavingcheck.app.widget.LeavingCheckWidgetProvider
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

private val Context.leavingCheckDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "leaving_check_prefs"
)

sealed interface NfcScanResult {
    data class CheckedExisting(val item: CheckItem) : NfcScanResult
    data class CreatedNew(val item: CheckItem) : NfcScanResult
}

enum class AutoResetReason {
    HOME_WIFI_RETURN,
    DAILY_SCHEDULED_TIME
}

data class LeavingCheckPersistedData(
    val items: List<CheckItem>,
    val settings: AppSettingsState
)

class LeavingCheckRepository(private val context: Context) {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private object Keys {
        val ITEMS_JSON = stringPreferencesKey("check_items_json")
        val INITIALIZED = booleanPreferencesKey("seeded_default_items")
        val HOME_WIFI_SSID = stringPreferencesKey("home_wifi_ssid")
        val HOME_WIFI_RESET_ENABLED = booleanPreferencesKey("home_wifi_reset_enabled")
        val MIN_AWAY_MINUTES_FOR_RESET = intPreferencesKey("min_away_minutes_for_reset")
        val WAS_AWAY_FROM_HOME_WIFI = booleanPreferencesKey("was_away_from_home_wifi")
        val LEFT_HOME_WIFI_TS = longPreferencesKey("left_home_wifi_timestamp")
        val DAILY_TIME_RESET_ENABLED = booleanPreferencesKey("daily_time_reset_enabled")
        val DAILY_RESET_TIME = stringPreferencesKey("daily_reset_time")
        val LAST_DAILY_RESET_DATE = stringPreferencesKey("last_daily_reset_date")
        val LAST_AUTO_RESET_TS = longPreferencesKey("last_auto_reset_timestamp")
        val THEME_MODE = stringPreferencesKey("theme_mode")
    }

    val dataFlow: Flow<LeavingCheckPersistedData> = context.leavingCheckDataStore.data.map { prefs ->
        val items = decodeItems(prefs)
        val themeMode = prefs[Keys.THEME_MODE]?.let { raw ->
            runCatching { AppThemeMode.valueOf(raw) }.getOrNull()
        } ?: AppThemeMode.SYSTEM

        val settings = AppSettingsState(
            homeWifiSsid = prefs[Keys.HOME_WIFI_SSID]?.takeIf { it.isNotBlank() },
            homeWifiResetEnabled = prefs[Keys.HOME_WIFI_RESET_ENABLED] ?: true,
            minAwayMinutesForReset = (prefs[Keys.MIN_AWAY_MINUTES_FOR_RESET] ?: 10).coerceAtLeast(0),
            wasAwayFromHomeWifi = prefs[Keys.WAS_AWAY_FROM_HOME_WIFI] ?: false,
            leftHomeWifiTimestamp = prefs[Keys.LEFT_HOME_WIFI_TS],
            dailyTimeResetEnabled = prefs[Keys.DAILY_TIME_RESET_ENABLED] ?: false,
            dailyResetTime = prefs[Keys.DAILY_RESET_TIME] ?: "04:00",
            lastDailyResetDate = prefs[Keys.LAST_DAILY_RESET_DATE],
            lastAutoResetTimestamp = prefs[Keys.LAST_AUTO_RESET_TS],
            themeMode = themeMode
        )

        LeavingCheckPersistedData(items = items, settings = settings)
    }

    suspend fun toggleItem(id: String) {
        val now = System.currentTimeMillis()
        updateItems { list ->
            list.map { item ->
                if (item.id == id) {
                    val nextChecked = !item.isChecked
                    item.copy(
                        isChecked = nextChecked,
                        lastCheckedTimestamp = if (nextChecked) now else item.lastCheckedTimestamp
                    )
                } else {
                    item
                }
            }
        }
    }

    suspend fun addItem(title: String) {
        val trimmed = title.trim()
        if (trimmed.isEmpty()) return
        updateItems { list -> list + CheckItem(title = trimmed) }
    }

    suspend fun renameItem(id: String, newTitle: String) {
        val trimmed = newTitle.trim()
        if (trimmed.isEmpty()) return
        updateItems { list ->
            list.map { item -> if (item.id == id) item.copy(title = trimmed) else item }
        }
    }

    suspend fun deleteItem(id: String) {
        updateItems { list -> list.filterNot { it.id == id } }
    }

    suspend fun unlinkNfcTag(id: String) {
        updateItems { list ->
            list.map { item -> if (item.id == id) item.copy(nfcTagUid = null) else item }
        }
    }

    suspend fun resetAllChecks() {
        updateItems { list -> list.map { it.copy(isChecked = false) } }
    }

    suspend fun handleNfcTagScanned(rawUid: String): NfcScanResult {
        val normalizedUid = rawUid.trim().uppercase()
        val now = System.currentTimeMillis()
        lateinit var result: NfcScanResult

        context.leavingCheckDataStore.edit { prefs ->
            val currentItems = decodeItems(prefs)
            val existing = currentItems.firstOrNull {
                it.nfcTagUid.equals(normalizedUid, ignoreCase = true)
            }

            val updatedItems = if (existing != null) {
                val updated = existing.copy(
                    isChecked = true,
                    lastCheckedTimestamp = now
                )
                result = NfcScanResult.CheckedExisting(updated)
                currentItems.map { if (it.id == existing.id) updated else it }
            } else {
                val nextIndex = nextAutoNfcNumber(currentItems)
                val created = CheckItem(
                    title = "NFC-Check #$nextIndex",
                    nfcTagUid = normalizedUid,
                    isChecked = true,
                    lastCheckedTimestamp = now
                )
                result = NfcScanResult.CreatedNew(created)
                currentItems + created
            }

            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
        }

        LeavingCheckWidgetProvider.requestUpdate(context)
        return result
    }

    suspend fun setHomeWifiSsid(ssid: String?) {
        val clean = ssid?.trim()?.removeSurrounding("\\"")?.takeIf { it.isNotEmpty() }
        context.leavingCheckDataStore.edit { prefs ->
            if (clean == null) {
                prefs.remove(Keys.HOME_WIFI_SSID)
            } else {
                prefs[Keys.HOME_WIFI_SSID] = clean
            }
            prefs[Keys.WAS_AWAY_FROM_HOME_WIFI] = false
            prefs.remove(Keys.LEFT_HOME_WIFI_TS)
        }
    }

    suspend fun setHomeWifiResetEnabled(enabled: Boolean) {
        context.leavingCheckDataStore.edit { prefs ->
            prefs[Keys.HOME_WIFI_RESET_ENABLED] = enabled
        }
    }

    suspend fun setMinAwayMinutesForReset(minutes: Int) {
        context.leavingCheckDataStore.edit { prefs ->
            prefs[Keys.MIN_AWAY_MINUTES_FOR_RESET] = minutes.coerceAtLeast(0)
        }
    }

    suspend fun setDailyTimeReset(enabled: Boolean, timeHHmm: String? = null) {
        context.leavingCheckDataStore.edit { prefs ->
            prefs[Keys.DAILY_TIME_RESET_ENABLED] = enabled
            if (timeHHmm != null && isValidTimeFormat(timeHHmm)) {
                prefs[Keys.DAILY_RESET_TIME] = timeHHmm
            }
        }
    }

    suspend fun setThemeMode(mode: AppThemeMode) {
        context.leavingCheckDataStore.edit { prefs ->
            prefs[Keys.THEME_MODE] = mode.name
        }
    }

    /**
     * Prüft alle aktiven Auto-Reset-Regeln atomar:
     * 1. Täglicher Reset ab fester Uhrzeit (einmal pro Kalendertag)
     * 2. Rückkehr ins Heim-WLAN mit Mindest-Abwesenheitszeit (Karenzzeit):
     *    - Beim Verlassen wird nur wasAwayFromHomeWifi = true & leftHomeWifiTimestamp gespeichert (KEIN Reset unterwegs).
     *    - Erst bei Rückkehr ins Heim-WLAN wird geprüft, ob man mindestens minAwayMinutesForReset weg war.
     *      Kurzes Müllrausbringen (< Karenzzeit) löst keinen Reset aus.
     */
    suspend fun evaluateAutoResetRules(
        currentSsid: String?,
        nowMillis: Long = System.currentTimeMillis()
    ): AutoResetReason? {
        var triggeredReason: AutoResetReason? = null
        val normalizedCurrent = currentSsid?.trim()?.removeSurrounding("\\"")?.takeIf {
            it.isNotEmpty() && !it.equals("<unknown ssid>", ignoreCase = true)
        }

        context.leavingCheckDataStore.edit { prefs ->
            // 1. Täglicher Uhrzeit-Reset
            val dailyEnabled = prefs[Keys.DAILY_TIME_RESET_ENABLED] ?: false
            if (dailyEnabled) {
                val resetTime = prefs[Keys.DAILY_RESET_TIME] ?: "04:00"
                val todayKey = formatDateKey(nowMillis)
                val lastResetDate = prefs[Keys.LAST_DAILY_RESET_DATE]
                if (lastResetDate != todayKey && hasReachedTimeOfDay(nowMillis, resetTime)) {
                    resetItemsInPrefs(prefs, nowMillis)
                    prefs[Keys.LAST_DAILY_RESET_DATE] = todayKey
                    triggeredReason = AutoResetReason.DAILY_SCHEDULED_TIME
                }
            }

            // 2. Heim-WLAN-Rückkehr-Reset mit Karenzzeit
            val homeSsid = prefs[Keys.HOME_WIFI_SSID]?.trim()?.takeIf { it.isNotEmpty() }
            if (homeSsid != null) {
                val isOnHomeWifi = normalizedCurrent != null && normalizedCurrent == homeSsid
                val wasAway = prefs[Keys.WAS_AWAY_FROM_HOME_WIFI] ?: false
                val homeReturnEnabled = prefs[Keys.HOME_WIFI_RESET_ENABLED] ?: true
                val minAwayMinutes = (prefs[Keys.MIN_AWAY_MINUTES_FOR_RESET] ?: 10).coerceAtLeast(0)

                if (!isOnHomeWifi) {
                    prefs[Keys.WAS_AWAY_FROM_HOME_WIFI] = true
                    if (prefs[Keys.LEFT_HOME_WIFI_TS] == null) {
                        prefs[Keys.LEFT_HOME_WIFI_TS] = nowMillis
                    }
                } else {
                    if (wasAway && homeReturnEnabled) {
                        val leftTs = prefs[Keys.LEFT_HOME_WIFI_TS]
                        val elapsedMinutes = if (leftTs != null) {
                            ((nowMillis - leftTs).coerceAtLeast(0L)) / 60_000L
                        } else {
                            Long.MAX_VALUE
                        }

                        if (minAwayMinutes == 0 || elapsedMinutes >= minAwayMinutes) {
                            resetItemsInPrefs(prefs, nowMillis)
                            if (triggeredReason == null) {
                                triggeredReason = AutoResetReason.HOME_WIFI_RETURN
                            }
                        }
                    }
                    prefs[Keys.WAS_AWAY_FROM_HOME_WIFI] = false
                    prefs.remove(Keys.LEFT_HOME_WIFI_TS)
                }
            }
        }

        if (triggeredReason != null) {
            LeavingCheckWidgetProvider.requestUpdate(context)
        }
        return triggeredReason
    }

    private fun resetItemsInPrefs(
        prefs: androidx.datastore.preferences.core.MutablePreferences,
        nowMillis: Long
    ) {
        val currentItems = decodeItems(prefs)
        val resetItems = currentItems.map { it.copy(isChecked = false) }
        prefs[Keys.INITIALIZED] = true
        prefs[Keys.ITEMS_JSON] = json.encodeToString(resetItems)
        prefs[Keys.LAST_AUTO_RESET_TS] = nowMillis
    }

    private suspend fun updateItems(transform: (List<CheckItem>) -> List<CheckItem>) {
        context.leavingCheckDataStore.edit { prefs ->
            val updated = transform(decodeItems(prefs))
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updated)
        }
        LeavingCheckWidgetProvider.requestUpdate(context)
    }

    private fun decodeItems(prefs: Preferences): List<CheckItem> {
        val raw = prefs[Keys.ITEMS_JSON]
        return when {
            raw != null -> runCatching { json.decodeFromString<List<CheckItem>>(raw) }
                .getOrDefault(emptyList())
            prefs[Keys.INITIALIZED] != true -> defaultStarterItems()
            else -> emptyList()
        }
    }

    private fun nextAutoNfcNumber(items: List<CheckItem>): Int {
        val prefix = "NFC-Check #"
        val maxExisting = items.mapNotNull { item ->
            if (item.title.startsWith(prefix)) {
                item.title.removePrefix(prefix).toIntOrNull()
            } else {
                null
            }
        }.maxOrNull() ?: 0
        return maxExisting + 1
    }

    private fun isValidTimeFormat(value: String): Boolean {
        val parts = value.split(":")
        if (parts.size != 2) return false
        val hour = parts[0].toIntOrNull() ?: return false
        val minute = parts[1].toIntOrNull() ?: return false
        return hour in 0..23 && minute in 0..59
    }

    private fun formatDateKey(nowMillis: Long): String {
        return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(nowMillis))
    }

    private fun hasReachedTimeOfDay(nowMillis: Long, timeHHmm: String): Boolean {
        val parts = timeHHmm.split(":")
        val targetHour = parts.getOrNull(0)?.toIntOrNull() ?: 4
        val targetMinute = parts.getOrNull(1)?.toIntOrNull() ?: 0
        val cal = Calendar.getInstance().apply { timeInMillis = nowMillis }
        val currentMinutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
        val targetMinutes = targetHour * 60 + targetMinute
        return currentMinutes >= targetMinutes
    }

    private fun defaultStarterItems(): List<CheckItem> = listOf(
        CheckItem(title = "Herd aus"),
        CheckItem(title = "Fenster geschlossen"),
        CheckItem(title = "Wohnungstür abgeschlossen"),
        CheckItem(title = "Schlüssel & Geldbörse")
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/widget/LeavingCheckWidgetProvider.kt',
    category: 'Homescreen-Widget',
    language: 'kotlin',
    summary: 'Responsives Android-Homescreen-Anzeigewidget (2×1 bis 4×2) mit Status, letztem Prüfzeitpunkt & App-Start bei Klick',
    content: `package com.leavingcheck.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.leavingcheck.app.LeavingCheckApplication
import com.leavingcheck.app.MainActivity
import com.leavingcheck.app.R
import com.leavingcheck.app.data.CheckItem
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

class LeavingCheckWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val items = loadItems(context)
                appWidgetIds.forEach { widgetId ->
                    val options = appWidgetManager.getAppWidgetOptions(widgetId)
                    val views = buildRemoteViews(context, items, options)
                    appWidgetManager.updateAppWidget(widgetId, views)
                }
            } finally {
                pendingResult.finish()
            }
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val items = loadItems(context)
                val views = buildRemoteViews(context, items, newOptions)
                appWidgetManager.updateAppWidget(appWidgetId, views)
            } finally {
                pendingResult.finish()
            }
        }
    }

    private suspend fun loadItems(context: Context): List<CheckItem> {
        val app = context.applicationContext as? LeavingCheckApplication ?: return emptyList()
        return runCatching { app.repository.dataFlow.first().items }
            .getOrDefault(emptyList())
    }

    private fun buildRemoteViews(
        context: Context,
        items: List<CheckItem>,
        options: Bundle
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_leaving_check)

        val total = items.size
        val checked = items.count { it.isChecked }
        val openItems = items.filterNot { it.isChecked }
        val allChecked = total > 0 && openItems.isEmpty()

        val lastCheckedTs = items.mapNotNull { it.lastCheckedTimestamp }.maxOrNull()
        val formattedTime = formatWidgetTimestamp(lastCheckedTs)

        val minHeightDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 40)
        val minWidthDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 110)
        val isExpanded = minHeightDp >= 95 || (minWidthDp >= 220 && minHeightDp >= 80)

        when {
            total == 0 -> {
                views.setInt(R.id.widget_root, "setBackgroundResource", R.drawable.widget_bg_empty)
                views.setImageViewResource(R.id.widget_icon, R.drawable.ic_widget_pending)
                views.setTextViewText(R.id.widget_title, "Keine Punkte")
                views.setTextColor(R.id.widget_title, Color.parseColor("#0F172A"))
                views.setTextViewText(R.id.widget_timestamp, "Tippen zum Anlegen")
                views.setTextColor(R.id.widget_timestamp, Color.parseColor("#475569"))
            }

            allChecked -> {
                views.setInt(R.id.widget_root, "setBackgroundResource", R.drawable.widget_bg_ready)
                views.setImageViewResource(R.id.widget_icon, R.drawable.ic_widget_ready)
                views.setTextViewText(R.id.widget_title, "Alles geprüft")
                views.setTextColor(R.id.widget_title, Color.parseColor("#14532D"))
                views.setTextViewText(R.id.widget_timestamp, "Zuletzt: $formattedTime")
                views.setTextColor(R.id.widget_timestamp, Color.parseColor("#166534"))
            }

            else -> {
                views.setInt(R.id.widget_root, "setBackgroundResource", R.drawable.widget_bg_pending)
                views.setImageViewResource(R.id.widget_icon, R.drawable.ic_widget_pending)
                views.setTextViewText(R.id.widget_title, "\${openItems.size} von $total offen")
                views.setTextColor(R.id.widget_title, Color.parseColor("#78350F"))
                views.setTextViewText(R.id.widget_timestamp, "Zuletzt: $formattedTime")
                views.setTextColor(R.id.widget_timestamp, Color.parseColor("#92400E"))
            }
        }

        if (isExpanded) {
            views.setViewVisibility(R.id.widget_expanded_container, View.VISIBLE)
            val detailText = when {
                total == 0 -> "Lege Prüfpunkte an oder scanne einen NFC-Sticker."
                allChecked -> "Alle $total Punkte bestätigt – bereit zum Gehen."
                else -> openItems.take(3).joinToString(separator = "\\n") { "• \${it.title}" } +
                    if (openItems.size > 3) "\\n+ \${openItems.size - 3} weitere" else ""
            }
            views.setTextViewText(R.id.widget_details, detailText)
            views.setTextViewText(
                R.id.widget_footer_hint,
                if (allChecked) "$checked/$total erledigt · App öffnen" else "Tippen zum Abhaken"
            )
        } else {
            views.setViewVisibility(R.id.widget_expanded_container, View.GONE)
        }

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)

        return views
    }

    private fun formatWidgetTimestamp(timestamp: Long?): String {
        if (timestamp == null) return "Noch nie geprüft"
        val now = System.currentTimeMillis()
        val targetCal = Calendar.getInstance().apply { timeInMillis = timestamp }
        val todayCal = Calendar.getInstance().apply { timeInMillis = now }
        val timeStr = SimpleDateFormat("HH:mm", Locale.GERMANY).format(Date(timestamp))

        val isToday = targetCal.get(Calendar.YEAR) == todayCal.get(Calendar.YEAR) &&
            targetCal.get(Calendar.DAY_OF_YEAR) == todayCal.get(Calendar.DAY_OF_YEAR)
        if (isToday) return "Heute, $timeStr Uhr"

        val yesterdayCal = Calendar.getInstance().apply {
            timeInMillis = now
            add(Calendar.DAY_OF_YEAR, -1)
        }
        val isYesterday = targetCal.get(Calendar.YEAR) == yesterdayCal.get(Calendar.YEAR) &&
            targetCal.get(Calendar.DAY_OF_YEAR) == yesterdayCal.get(Calendar.DAY_OF_YEAR)
        if (isYesterday) return "Gestern, $timeStr Uhr"

        val dateStr = SimpleDateFormat("dd.MM.", Locale.GERMANY).format(Date(timestamp))
        return "$dateStr, $timeStr Uhr"
    }

    companion object {
        fun requestUpdate(context: Context) {
            val appContext = context.applicationContext
            val manager = AppWidgetManager.getInstance(appContext)
            val component = ComponentName(appContext, LeavingCheckWidgetProvider::class.java)
            val ids = manager.getAppWidgetIds(component)
            if (ids.isEmpty()) return

            val updateIntent = Intent(appContext, LeavingCheckWidgetProvider::class.java).apply {
                action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
            }
            appContext.sendBroadcast(updateIntent)
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/nfc/NfcTagParser.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Extrahiert die Hardware-UID aus Tag.id als Hex-String für Android 8 bis 15',
    content: `package com.leavingcheck.app.nfc

import android.content.Intent
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.os.Build

object NfcTagParser {

    private val nfcActions = setOf(
        NfcAdapter.ACTION_NDEF_DISCOVERED,
        NfcAdapter.ACTION_TECH_DISCOVERED,
        NfcAdapter.ACTION_TAG_DISCOVERED
    )

    fun extractTagUidHex(intent: Intent?): String? {
        if (intent == null || intent.action !in nfcActions) return null

        val tag: Tag? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(NfcAdapter.EXTRA_TAG, Tag::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(NfcAdapter.EXTRA_TAG)
        }

        val idBytes = tag?.id ?: intent.getByteArrayExtra(NfcAdapter.EXTRA_ID)
        if (idBytes == null || idBytes.isEmpty()) return null

        return idBytes.joinToString(separator = ":") { byte ->
            "%02X".format(byte.toInt() and 0xFF)
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/nfc/HapticFeedbackHelper.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Kurzes haptisches Vibrations-Feedback bei erfolgreicher NFC-Bestätigung',
    content: `package com.leavingcheck.app.nfc

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

object HapticFeedbackHelper {

    fun vibrateNfcConfirmation(context: Context) {
        val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val manager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            manager?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }

        if (vibrator?.hasVibrator() == true) {
            val effect = VibrationEffect.createOneShot(55L, VibrationEffect.DEFAULT_AMPLITUDE)
            vibrator.vibrate(effect)
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/wifi/WifiSsidReader.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Liest die aktuelle WLAN-SSID über ConnectivityManager (API 29+) und WifiManager-Fallback',
    content: `package com.leavingcheck.app.wifi

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiInfo
import android.net.wifi.WifiManager
import android.os.Build
import androidx.core.content.ContextCompat

object WifiSsidReader {

    fun hasLocationPermission(context: Context): Boolean {
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
    }

    fun hasBackgroundLocationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.ACCESS_BACKGROUND_LOCATION
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun readCurrentSsid(context: Context): String? {
        if (!hasLocationPermission(context)) return null

        val connectivityManager =
            context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        val activeNetwork = connectivityManager?.activeNetwork
        val capabilities = activeNetwork?.let { connectivityManager.getNetworkCapabilities(it) }

        if (capabilities == null || !capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
            return null
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val transportWifiInfo = capabilities.transportInfo as? WifiInfo
            val cleaned = cleanSsid(transportWifiInfo?.ssid)
            if (cleaned != null) return cleaned
        }

        val wifiManager =
            context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
        @Suppress("DEPRECATION")
        val legacySsid = wifiManager?.connectionInfo?.ssid
        return cleanSsid(legacySsid)
    }

    fun cleanSsid(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim().removeSurrounding("\\"")
        if (trimmed.isEmpty() || trimmed.equals("<unknown ssid>", ignoreCase = true)) {
            return null
        }
        return trimmed
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/wifi/HomeWifiMonitor.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'ConnectivityManager.NetworkCallback (mit FLAG_INCLUDE_LOCATION_INFO ab Android 12) für Live-Reset',
    content: `package com.leavingcheck.app.wifi

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiInfo
import android.os.Build
import com.leavingcheck.app.data.AutoResetReason
import com.leavingcheck.app.data.LeavingCheckRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class HomeWifiMonitor(
    private val context: Context,
    private val repository: LeavingCheckRepository,
    private val onAutoResetTriggered: (AutoResetReason) -> Unit = {}
) {
    private val connectivityManager =
        context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var isRegistered = false

    private val networkCallback: ConnectivityManager.NetworkCallback =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            object : ConnectivityManager.NetworkCallback(FLAG_INCLUDE_LOCATION_INFO) {
                override fun onCapabilitiesChanged(
                    network: Network,
                    networkCapabilities: NetworkCapabilities
                ) {
                    val info = networkCapabilities.transportInfo as? WifiInfo
                    val ssid = WifiSsidReader.cleanSsid(info?.ssid)
                        ?: WifiSsidReader.readCurrentSsid(context)
                    evaluateSsid(ssid)
                }

                override fun onLost(network: Network) {
                    evaluateSsid(null)
                }
            }
        } else {
            object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    evaluateSsid(WifiSsidReader.readCurrentSsid(context))
                }

                override fun onCapabilitiesChanged(
                    network: Network,
                    networkCapabilities: NetworkCapabilities
                ) {
                    evaluateSsid(WifiSsidReader.readCurrentSsid(context))
                }

                override fun onLost(network: Network) {
                    evaluateSsid(null)
                }
            }
        }

    fun start() {
        if (isRegistered) return
        val request = NetworkRequest.Builder()
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .build()

        runCatching {
            connectivityManager.registerNetworkCallback(request, networkCallback)
            isRegistered = true
        }

        evaluateSsid(WifiSsidReader.readCurrentSsid(context))
    }

    fun stop() {
        if (!isRegistered) return
        runCatching {
            connectivityManager.unregisterNetworkCallback(networkCallback)
        }
        isRegistered = false
    }

    private fun evaluateSsid(ssid: String?) {
        scope.launch {
            val reason = repository.evaluateAutoResetRules(ssid)
            if (reason != null) {
                onAutoResetTriggered(reason)
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/wifi/HomeWifiCheckWorker.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Periodischer WorkManager-Hintergrundcheck alle 15 Minuten für Heim-WLAN-Rückkehr & Uhrzeit-Reset',
    content: `package com.leavingcheck.app.wifi

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.leavingcheck.app.LeavingCheckApplication
import java.util.concurrent.TimeUnit

class HomeWifiCheckWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val app = applicationContext as? LeavingCheckApplication
            ?: return Result.success()

        val currentSsid = WifiSsidReader.readCurrentSsid(applicationContext)
        app.repository.evaluateAutoResetRules(currentSsid)
        return Result.success()
    }
}

object HomeWifiWorkScheduler {
    private const val UNIQUE_WORK_NAME = "leaving_check_auto_reset_periodic"

    fun schedule(context: Context) {
        val request = PeriodicWorkRequestBuilder<HomeWifiCheckWorker>(
            15,
            TimeUnit.MINUTES
        ).build()

        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            UNIQUE_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            request
        )
    }
}
`,
  },
];
