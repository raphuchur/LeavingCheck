package com.leavingcheck.app.data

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
        addItemAndReturn(title)
    }

    suspend fun addItemAndReturn(title: String): CheckItem? {
        val trimmed = title.trim()
        if (trimmed.isEmpty()) return null
        val created = CheckItem(title = trimmed)
        updateItems { list -> list + created }
        return created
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

    suspend fun linkNfcTagToItem(itemId: String, rawUid: String?) {
        val normalizedUid = rawUid?.trim()?.uppercase()?.takeIf { it.isNotEmpty() }
        updateItems { list ->
            list.map { item ->
                when {
                    item.id == itemId -> item.copy(nfcTagUid = normalizedUid ?: item.nfcTagUid)
                    normalizedUid != null && item.nfcTagUid.equals(normalizedUid, ignoreCase = true) ->
                        item.copy(nfcTagUid = null)
                    else -> item
                }
            }
        }
    }

    suspend fun resetAllChecks() {
        updateItems { list -> list.map { it.copy(isChecked = false) } }
    }

    suspend fun handleNfcTagScanned(
        rawUid: String?,
        payloadItemId: String? = null
    ): NfcScanResult? {
        val normalizedUid = rawUid?.trim()?.uppercase()?.takeIf { it.isNotEmpty() }
        val normalizedItemId = payloadItemId?.trim()?.takeIf { it.isNotEmpty() }
        if (normalizedUid == null && normalizedItemId == null) return null

        val now = System.currentTimeMillis()
        var result: NfcScanResult? = null

        context.leavingCheckDataStore.edit { prefs ->
            val currentItems = decodeItems(prefs)
            val existingByPayload = normalizedItemId?.let { targetId ->
                currentItems.firstOrNull { it.id == targetId }
            }
            val existingByUid = normalizedUid?.let { uid ->
                currentItems.firstOrNull { it.nfcTagUid.equals(uid, ignoreCase = true) }
            }
            val existing = existingByPayload ?: existingByUid

            val updatedItems = if (existing != null) {
                val updated = existing.copy(
                    isChecked = true,
                    lastCheckedTimestamp = now,
                    nfcTagUid = normalizedUid ?: existing.nfcTagUid
                )
                result = NfcScanResult.CheckedExisting(updated)
                currentItems.map { item ->
                    when {
                        item.id == existing.id -> updated
                        normalizedUid != null && item.nfcTagUid.equals(normalizedUid, ignoreCase = true) ->
                            item.copy(nfcTagUid = null)
                        else -> item
                    }
                }
            } else if (normalizedUid != null) {
                val nextIndex = nextAutoNfcNumber(currentItems)
                val created = CheckItem(
                    title = "NFC-Check #$nextIndex",
                    nfcTagUid = normalizedUid,
                    isChecked = true,
                    lastCheckedTimestamp = now
                )
                result = NfcScanResult.CreatedNew(created)
                currentItems + created
            } else {
                currentItems
            }

            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
        }

        if (result != null) {
            LeavingCheckWidgetProvider.requestUpdate(context)
        }
        return result
    }

    suspend fun setHomeWifiSsid(ssid: String?) {
        val clean = ssid?.trim()?.removeSurrounding("\"")?.takeIf { it.isNotEmpty() }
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
        val normalizedCurrent = currentSsid?.trim()?.removeSurrounding("\"")?.takeIf {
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
