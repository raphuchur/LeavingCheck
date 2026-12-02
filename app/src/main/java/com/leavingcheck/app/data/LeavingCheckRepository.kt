package com.leavingcheck.app.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.MutablePreferences
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.leavingcheck.app.i18n.AppStrings
import com.leavingcheck.app.i18n.LANGUAGE_SYSTEM
import com.leavingcheck.app.i18n.LocalizationManager
import com.leavingcheck.app.nfc.LeavingCheckNfcPayload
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
    data class CheckedExisting(
        val item: CheckItem,
        val home: HomeProfile,
        val switchedHome: Boolean,
        val needsTagRewrite: Boolean = false,
        val outdatedTagHomeName: String? = null,
        val outdatedTagItemTitle: String? = null,
        val syncedNamesFromTag: Boolean = false
    ) : NfcScanResult

    data class CreatedFromSharedTag(
        val item: CheckItem,
        val home: HomeProfile,
        val createdHome: Boolean,
        val switchedHome: Boolean
    ) : NfcScanResult

    data class CreatedNew(
        val item: CheckItem,
        val home: HomeProfile
    ) : NfcScanResult
}

sealed interface AutoResetEvent {
    data class HomeWifiReturn(val homeName: String) : AutoResetEvent
    data object DailyScheduledTime : AutoResetEvent
}

data class WifiEvaluationOutcome(
    val resetEvent: AutoResetEvent? = null,
    val switchedHomeName: String? = null
)

data class LeavingCheckPersistedData(
    val homes: List<HomeProfile>,
    val items: List<CheckItem>,
    val settings: AppSettingsState
) {
    val activeHome: HomeProfile
        get() = homes.firstOrNull { it.id == settings.activeHomeId } ?: homes.first()

    val activeHomeItems: List<CheckItem>
        get() = items.filter { it.homeId == activeHome.id }
}

class LeavingCheckRepository(
    private val context: Context,
    private val localizationManager: LocalizationManager = LocalizationManager(context)
) {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private object Keys {
        val HOMES_JSON = stringPreferencesKey("homes_json")
        val ACTIVE_HOME_ID = stringPreferencesKey("active_home_id")
        val ITEMS_JSON = stringPreferencesKey("check_items_json")
        val INITIALIZED = booleanPreferencesKey("seeded_default_items")

        // Legacy single-home keys (nur für nahtlose Migration bestehender Nutzer)
        val LEGACY_HOME_WIFI_SSID = stringPreferencesKey("home_wifi_ssid")
        val LEGACY_WAS_AWAY_FROM_HOME_WIFI = booleanPreferencesKey("was_away_from_home_wifi")
        val LEGACY_LEFT_HOME_WIFI_TS = longPreferencesKey("left_home_wifi_timestamp")

        val HOME_WIFI_RESET_ENABLED = booleanPreferencesKey("home_wifi_reset_enabled")
        val MIN_AWAY_MINUTES_FOR_RESET = intPreferencesKey("min_away_minutes_for_reset")
        val DAILY_TIME_RESET_ENABLED = booleanPreferencesKey("daily_time_reset_enabled")
        val DAILY_RESET_TIME = stringPreferencesKey("daily_reset_time")
        val LAST_DAILY_RESET_DATE = stringPreferencesKey("last_daily_reset_date")
        val LAST_AUTO_RESET_TS = longPreferencesKey("last_auto_reset_timestamp")
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val LANGUAGE_CODE = stringPreferencesKey("language_code")
        val HAS_COMPLETED_ONBOARDING = booleanPreferencesKey("has_completed_onboarding")
        val AUTO_UPDATE_CHECK_ENABLED = booleanPreferencesKey("auto_update_check_enabled")
        val LAST_UPDATE_CHECK_TS = longPreferencesKey("last_update_check_timestamp")
        val DISMISSED_UPDATE_VERSION = stringPreferencesKey("dismissed_update_version")
    }

    val dataFlow: Flow<LeavingCheckPersistedData> = context.leavingCheckDataStore.data.map { prefs ->
        val homes = decodeHomes(prefs)
        val rawActiveHomeId = prefs[Keys.ACTIVE_HOME_ID]
        val resolvedActiveHomeId = homes.firstOrNull { it.id == rawActiveHomeId }?.id
            ?: homes.first().id
        val items = decodeItems(prefs, homes)
        val themeMode = prefs[Keys.THEME_MODE]?.let { raw ->
            runCatching { AppThemeMode.valueOf(raw) }.getOrNull()
        } ?: AppThemeMode.SYSTEM

        val settings = AppSettingsState(
            activeHomeId = resolvedActiveHomeId,
            homeWifiResetEnabled = prefs[Keys.HOME_WIFI_RESET_ENABLED] ?: true,
            minAwayMinutesForReset = (prefs[Keys.MIN_AWAY_MINUTES_FOR_RESET] ?: 10).coerceAtLeast(0),
            dailyTimeResetEnabled = prefs[Keys.DAILY_TIME_RESET_ENABLED] ?: false,
            dailyResetTime = prefs[Keys.DAILY_RESET_TIME] ?: "04:00",
            lastDailyResetDate = prefs[Keys.LAST_DAILY_RESET_DATE],
            lastAutoResetTimestamp = prefs[Keys.LAST_AUTO_RESET_TS],
            themeMode = themeMode,
            languageCode = prefs[Keys.LANGUAGE_CODE]?.takeIf { it.isNotBlank() } ?: LANGUAGE_SYSTEM,
            hasCompletedOnboarding = prefs[Keys.HAS_COMPLETED_ONBOARDING] ?: false,
            autoUpdateCheckEnabled = prefs[Keys.AUTO_UPDATE_CHECK_ENABLED] ?: true,
            lastUpdateCheckTimestamp = prefs[Keys.LAST_UPDATE_CHECK_TS],
            dismissedUpdateVersion = prefs[Keys.DISMISSED_UPDATE_VERSION]
        )

        LeavingCheckPersistedData(
            homes = homes,
            items = items,
            settings = settings
        )
    }

    suspend fun selectActiveHome(homeId: String) {
        var changed = false
        context.leavingCheckDataStore.edit { prefs ->
            val homes = decodeHomes(prefs)
            if (homes.any { it.id == homeId }) {
                prefs[Keys.HOMES_JSON] = json.encodeToString(homes)
                prefs[Keys.ACTIVE_HOME_ID] = homeId
                changed = true
            }
        }
        if (changed) {
            LeavingCheckWidgetProvider.requestUpdate(context)
        }
    }

    suspend fun addHome(
        name: String,
        initialWifiSsid: String? = null,
        addStarterItems: Boolean = true
    ): HomeProfile? {
        val cleanName = name.trim()
        if (cleanName.isEmpty()) return null
        val cleanSsid = sanitizeSsid(initialWifiSsid)
        val created = HomeProfile(
            name = cleanName,
            wifiSsids = listOfNotNull(cleanSsid)
        )

        context.leavingCheckDataStore.edit { prefs ->
            val currentHomes = decodeHomes(prefs)
            val deduplicatedHomes = if (cleanSsid != null) {
                currentHomes.map { home ->
                    home.copy(wifiSsids = home.wifiSsids.filterNot { it.equals(cleanSsid, ignoreCase = true) })
                }
            } else {
                currentHomes
            }
            val updatedHomes = deduplicatedHomes + created
            val strings = resolveStringsFor(prefs)
            val currentItems = decodeItems(prefs, currentHomes)
            val updatedItems = if (addStarterItems) {
                currentItems + defaultStarterItemsForHome(created.id, strings)
            } else {
                currentItems
            }

            prefs[Keys.HOMES_JSON] = json.encodeToString(updatedHomes)
            prefs[Keys.ACTIVE_HOME_ID] = created.id
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
        }
        LeavingCheckWidgetProvider.requestUpdate(context)
        return created
    }

    suspend fun renameHome(homeId: String, newName: String): Int {
        val cleanName = newName.trim()
        if (cleanName.isEmpty()) return 0
        var linkedTagCount = 0
        context.leavingCheckDataStore.edit { prefs ->
            val currentHomes = decodeHomes(prefs)
            val targetHome = currentHomes.firstOrNull { it.id == homeId } ?: return@edit
            if (targetHome.name == cleanName) return@edit

            val updatedPrevious = (listOf(targetHome.name) + targetHome.previousNames)
                .map { it.trim() }
                .filter { it.isNotEmpty() && !it.equals(cleanName, ignoreCase = false) }
                .distinct()
                .take(6)

            val homes = currentHomes.map { home ->
                if (home.id == homeId) {
                    home.copy(name = cleanName, previousNames = updatedPrevious)
                } else {
                    home
                }
            }
            val updatedItems = decodeItems(prefs, currentHomes).map { item ->
                if (item.homeId == homeId && !item.nfcTagUid.isNullOrBlank()) {
                    linkedTagCount++
                    item.copy(needsTagRewrite = true)
                } else {
                    item
                }
            }
            prefs[Keys.HOMES_JSON] = json.encodeToString(homes)
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
        }
        LeavingCheckWidgetProvider.requestUpdate(context)
        return linkedTagCount
    }

    suspend fun deleteHome(homeId: String): Boolean {
        var deleted = false
        context.leavingCheckDataStore.edit { prefs ->
            val currentHomes = decodeHomes(prefs)
            if (currentHomes.size <= 1) return@edit
            if (currentHomes.none { it.id == homeId }) return@edit

            val remainingHomes = currentHomes.filterNot { it.id == homeId }
            val remainingItems = decodeItems(prefs, currentHomes).filterNot { it.homeId == homeId }
            val currentActive = prefs[Keys.ACTIVE_HOME_ID]
            val nextActive = if (currentActive == homeId || remainingHomes.none { it.id == currentActive }) {
                remainingHomes.first().id
            } else {
                currentActive!!
            }

            prefs[Keys.HOMES_JSON] = json.encodeToString(remainingHomes)
            prefs[Keys.ACTIVE_HOME_ID] = nextActive
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(remainingItems)
            deleted = true
        }
        if (deleted) {
            LeavingCheckWidgetProvider.requestUpdate(context)
        }
        return deleted
    }

    suspend fun addWifiSsidToHome(homeId: String, rawSsid: String): Boolean {
        val cleanSsid = sanitizeSsid(rawSsid) ?: return false
        var added = false
        context.leavingCheckDataStore.edit { prefs ->
            val homes = decodeHomes(prefs)
            if (homes.none { it.id == homeId }) return@edit

            val updatedHomes = homes.map { home ->
                val filtered = home.wifiSsids.filterNot { it.equals(cleanSsid, ignoreCase = true) }
                if (home.id == homeId) {
                    home.copy(
                        wifiSsids = filtered + cleanSsid,
                        wasAwayFromWifi = false,
                        leftWifiTimestamp = null
                    )
                } else {
                    home.copy(wifiSsids = filtered)
                }
            }
            prefs[Keys.HOMES_JSON] = json.encodeToString(updatedHomes)
            added = true
        }
        return added
    }

    suspend fun removeWifiSsidFromHome(homeId: String, ssid: String) {
        val cleanSsid = sanitizeSsid(ssid) ?: return
        context.leavingCheckDataStore.edit { prefs ->
            val updatedHomes = decodeHomes(prefs).map { home ->
                if (home.id == homeId) {
                    val remaining = home.wifiSsids.filterNot { it.equals(cleanSsid, ignoreCase = true) }
                    home.copy(
                        wifiSsids = remaining,
                        wasAwayFromWifi = if (remaining.isEmpty()) false else home.wasAwayFromWifi,
                        leftWifiTimestamp = if (remaining.isEmpty()) null else home.leftWifiTimestamp
                    )
                } else {
                    home
                }
            }
            prefs[Keys.HOMES_JSON] = json.encodeToString(updatedHomes)
        }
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

    suspend fun addItem(title: String, homeId: String? = null) {
        addItemAndReturn(title, homeId)
    }

    suspend fun addItemAndReturn(title: String, homeId: String? = null): CheckItem? {
        val trimmed = title.trim()
        if (trimmed.isEmpty()) return null
        var createdItem: CheckItem? = null
        context.leavingCheckDataStore.edit { prefs ->
            val homes = decodeHomes(prefs)
            val resolvedHomeId = resolveHomeId(prefs, homes, homeId)
            val created = CheckItem(
                homeId = resolvedHomeId,
                title = trimmed
            )
            createdItem = created
            val updated = decodeItems(prefs, homes) + created
            prefs[Keys.HOMES_JSON] = json.encodeToString(homes)
            prefs[Keys.ACTIVE_HOME_ID] = resolvedHomeId
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updated)
        }
        LeavingCheckWidgetProvider.requestUpdate(context)
        return createdItem
    }

    suspend fun renameItem(id: String, newTitle: String): Boolean {
        val trimmed = newTitle.trim()
        if (trimmed.isEmpty()) return false
        var markedForTagRewrite = false
        updateItems { list ->
            list.map { item ->
                if (item.id == id && item.title != trimmed) {
                    val updatedPrevious = (listOf(item.title) + item.previousTitles)
                        .map { it.trim() }
                        .filter { it.isNotEmpty() && !it.equals(trimmed, ignoreCase = false) }
                        .distinct()
                        .take(6)
                    val hasLinkedTag = !item.nfcTagUid.isNullOrBlank()
                    if (hasLinkedTag) markedForTagRewrite = true
                    item.copy(
                        title = trimmed,
                        previousTitles = updatedPrevious,
                        needsTagRewrite = hasLinkedTag
                    )
                } else {
                    item
                }
            }
        }
        return markedForTagRewrite
    }

    suspend fun deleteItem(id: String) {
        updateItems { list -> list.filterNot { it.id == id } }
    }

    suspend fun unlinkNfcTag(id: String) {
        updateItems { list ->
            list.map { item ->
                if (item.id == id) {
                    item.copy(nfcTagUid = null, needsTagRewrite = false)
                } else {
                    item
                }
            }
        }
    }

    suspend fun linkNfcTagToItem(itemId: String, rawUid: String?) {
        val normalizedUid = rawUid?.trim()?.uppercase()?.takeIf { it.isNotEmpty() }
        updateItems { list ->
            list.map { item ->
                when {
                    item.id == itemId -> item.copy(
                        nfcTagUid = normalizedUid ?: item.nfcTagUid,
                        needsTagRewrite = false
                    )
                    normalizedUid != null && item.nfcTagUid.equals(normalizedUid, ignoreCase = true) ->
                        item.copy(nfcTagUid = null, needsTagRewrite = false)
                    else -> item
                }
            }
        }
    }

    suspend fun resetChecksForHome(homeId: String) {
        updateItems { list ->
            list.map { item ->
                if (item.homeId == homeId) item.copy(isChecked = false) else item
            }
        }
    }

    suspend fun resetAllChecks() {
        updateItems { list -> list.map { it.copy(isChecked = false) } }
    }

    suspend fun handleNfcTagScanned(
        rawUid: String?,
        payload: LeavingCheckNfcPayload? = null
    ): NfcScanResult? {
        val normalizedUid = rawUid?.trim()?.uppercase()?.takeIf { it.isNotEmpty() }
        val itemIdOrPrefix = payload?.itemIdOrPrefix?.trim()?.takeIf { it.isNotEmpty() }
        val payloadHomeKey = payload?.homeShareKey?.trim()?.lowercase()?.takeIf { it.isNotEmpty() }
        val payloadHomeName = payload?.homeName?.trim()?.takeIf { it.isNotEmpty() }
        val payloadItemTitle = payload?.itemTitle?.trim()?.takeIf { it.isNotEmpty() }

        if (normalizedUid == null && itemIdOrPrefix == null && payloadItemTitle == null) return null

        val now = System.currentTimeMillis()
        var result: NfcScanResult? = null

        context.leavingCheckDataStore.edit { prefs ->
            val currentHomes = decodeHomes(prefs)
            val currentActiveId = resolveHomeId(prefs, currentHomes, null)
            val currentItems = decodeItems(prefs, currentHomes)

            // 1. Prüfe direkte Treffer auf bereits bekannte Items (ID, Präfix oder Hardware-UID)
            val existingById = itemIdOrPrefix?.let { target ->
                val cleanTarget = target.replace("-", "").lowercase()
                currentItems.firstOrNull { item ->
                    item.id.equals(target, ignoreCase = true) ||
                        (cleanTarget.length >= 6 &&
                            item.id.replace("-", "").lowercase().startsWith(cleanTarget))
                }
            }
            val existingByUid = normalizedUid?.let { uid ->
                currentItems.firstOrNull { it.nfcTagUid.equals(uid, ignoreCase = true) }
            }

            // 2. Ziel-Zuhause ermitteln (v2 ShareKey -> Name -> bestehender Treffer -> neues Zuhause -> aktives Zuhause)
            var updatedHomes = currentHomes
            var createdNewHome = false

            val resolvedHome: HomeProfile = when {
                payloadHomeKey != null -> {
                    val byKey = currentHomes.firstOrNull {
                        it.shareKey.equals(payloadHomeKey, ignoreCase = true)
                    }
                    val byName = payloadHomeName?.let { name ->
                        currentHomes.firstOrNull { it.name.equals(name, ignoreCase = true) }
                    }
                    when {
                        byKey != null -> byKey
                        byName != null -> {
                            val synced = byName.copy(shareKey = payloadHomeKey)
                            updatedHomes = currentHomes.map { if (it.id == byName.id) synced else it }
                            synced
                        }
                        payloadHomeName != null -> {
                            val created = HomeProfile(
                                shareKey = payloadHomeKey,
                                name = payloadHomeName
                            )
                            updatedHomes = currentHomes + created
                            createdNewHome = true
                            created
                        }
                        else -> currentHomes.first { it.id == currentActiveId }
                    }
                }

                payloadHomeName != null -> {
                    currentHomes.firstOrNull { it.name.equals(payloadHomeName, ignoreCase = true) }
                        ?: HomeProfile(name = payloadHomeName).also { created ->
                            updatedHomes = currentHomes + created
                            createdNewHome = true
                        }
                }

                existingById != null -> currentHomes.firstOrNull { it.id == existingById.homeId }
                    ?: currentHomes.first { it.id == currentActiveId }

                existingByUid != null -> currentHomes.firstOrNull { it.id == existingByUid.homeId }
                    ?: currentHomes.first { it.id == currentActiveId }

                else -> currentHomes.first { it.id == currentActiveId }
            }

            // 3. Ziel-Prüfpunkt im ermittelten Zuhause auflösen
            val existingByTitleInHome = payloadItemTitle?.let { title ->
                currentItems.firstOrNull {
                    it.homeId == resolvedHome.id && it.title.equals(title, ignoreCase = true)
                } ?: currentItems.firstOrNull { item ->
                    item.homeId == resolvedHome.id &&
                        item.previousTitles.any { prev -> matchesTagField(title, prev) }
                }
            }
            val existingItem = when {
                existingById != null && existingById.homeId == resolvedHome.id -> existingById
                existingByUid != null && existingByUid.homeId == resolvedHome.id -> existingByUid
                existingByTitleInHome != null -> existingByTitleInHome
                existingById != null && payload?.version == 1 -> existingById
                existingByUid != null && payload == null -> existingByUid
                else -> null
            }

            val switchedHome = resolvedHome.id != currentActiveId

            val updatedItems = if (existingItem != null) {
                var finalHome = resolvedHome
                var finalTitle = existingItem.title
                var finalPreviousTitles = existingItem.previousTitles
                var finalNeedsRewrite = existingItem.needsTagRewrite
                var outdatedHomeName: String? = null
                var outdatedItemTitle: String? = null
                var syncedFromTag = false

                if (payload?.version == 2) {
                    val homeNameDiffers = payloadHomeName != null &&
                        !matchesTagField(payloadHomeName, resolvedHome.name)
                    val itemTitleDiffers = payloadItemTitle != null &&
                        !matchesTagField(payloadItemTitle, existingItem.title)

                    val tagHomeIsKnownOld = payloadHomeName != null &&
                        resolvedHome.previousNames.any { matchesTagField(payloadHomeName, it) }
                    val tagItemIsKnownOld = payloadItemTitle != null &&
                        existingItem.previousTitles.any { matchesTagField(payloadItemTitle, it) }

                    if (!homeNameDiffers && !itemTitleDiffers) {
                        // Tag already carries up-to-date names (e.g. rewritten on another phone)
                        finalNeedsRewrite = false
                    } else if (existingItem.needsTagRewrite || tagHomeIsKnownOld || tagItemIsKnownOld) {
                        // Local rename is newer -> check off AND prompt user to rewrite physical tag
                        finalNeedsRewrite = true
                        outdatedHomeName = if (homeNameDiffers) payloadHomeName else null
                        outdatedItemTitle = if (itemTitleDiffers) payloadItemTitle else null
                    } else {
                        // Tag was updated on another device -> automatically adopt new local names!
                        if (homeNameDiffers && payloadHomeName != null) {
                            val nextPrevHomes = (listOf(resolvedHome.name) + resolvedHome.previousNames)
                                .map { it.trim() }
                                .filter { it.isNotEmpty() && it != payloadHomeName }
                                .distinct()
                                .take(6)
                            finalHome = resolvedHome.copy(
                                name = payloadHomeName,
                                previousNames = nextPrevHomes
                            )
                            updatedHomes = updatedHomes.map { h ->
                                if (h.id == finalHome.id) finalHome else h
                            }
                            syncedFromTag = true
                        }
                        if (itemTitleDiffers && payloadItemTitle != null) {
                            finalPreviousTitles = (listOf(existingItem.title) + existingItem.previousTitles)
                                .map { it.trim() }
                                .filter { it.isNotEmpty() && it != payloadItemTitle }
                                .distinct()
                                .take(6)
                            finalTitle = payloadItemTitle
                            syncedFromTag = true
                        }
                        finalNeedsRewrite = false
                    }
                } else if (existingItem.needsTagRewrite) {
                    // Legacy v1 / UID-only tag after a local rename -> prompt rewrite to v2 with new names
                    finalNeedsRewrite = true
                }

                val updated = existingItem.copy(
                    title = finalTitle,
                    previousTitles = finalPreviousTitles,
                    isChecked = true,
                    lastCheckedTimestamp = now,
                    nfcTagUid = normalizedUid ?: existingItem.nfcTagUid,
                    needsTagRewrite = finalNeedsRewrite
                )
                result = NfcScanResult.CheckedExisting(
                    item = updated,
                    home = finalHome,
                    switchedHome = switchedHome,
                    needsTagRewrite = finalNeedsRewrite,
                    outdatedTagHomeName = outdatedHomeName,
                    outdatedTagItemTitle = outdatedItemTitle,
                    syncedNamesFromTag = syncedFromTag
                )
                currentItems.map { item ->
                    when {
                        item.id == existingItem.id -> updated
                        normalizedUid != null && item.nfcTagUid.equals(normalizedUid, ignoreCase = true) ->
                            item.copy(nfcTagUid = null, needsTagRewrite = false)
                        else -> item
                    }
                }
            } else if (payload?.version == 2 && payloadItemTitle != null) {
                // Offline-Sharing vom Partner-Handy: direkt mit richtigem Namen & Zuhause anlegen!
                val created = CheckItem(
                    homeId = resolvedHome.id,
                    title = payloadItemTitle,
                    nfcTagUid = normalizedUid,
                    isChecked = true,
                    lastCheckedTimestamp = now
                )
                result = NfcScanResult.CreatedFromSharedTag(
                    item = created,
                    home = resolvedHome,
                    createdHome = createdNewHome,
                    switchedHome = switchedHome
                )
                val cleaned = if (normalizedUid != null) {
                    currentItems.map { item ->
                        if (item.nfcTagUid.equals(normalizedUid, ignoreCase = true)) {
                            item.copy(nfcTagUid = null)
                        } else {
                            item
                        }
                    }
                } else {
                    currentItems
                }
                cleaned + created
            } else if (normalizedUid != null) {
                val strings = resolveStringsFor(prefs)
                val prefix = strings["defaults.nfc_auto_prefix"]
                val nextIndex = nextAutoNfcNumber(
                    currentItems.filter { it.homeId == resolvedHome.id },
                    prefix
                )
                val created = CheckItem(
                    homeId = resolvedHome.id,
                    title = "$prefix$nextIndex",
                    nfcTagUid = normalizedUid,
                    isChecked = true,
                    lastCheckedTimestamp = now
                )
                result = NfcScanResult.CreatedNew(
                    item = created,
                    home = resolvedHome
                )
                currentItems + created
            } else {
                currentItems
            }

            prefs[Keys.HOMES_JSON] = json.encodeToString(updatedHomes)
            prefs[Keys.ACTIVE_HOME_ID] = resolvedHome.id
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
        }

        if (result != null) {
            LeavingCheckWidgetProvider.requestUpdate(context)
        }
        return result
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

    suspend fun setLanguageCode(code: String) {
        val clean = code.trim().lowercase(Locale.ROOT).ifBlank { LANGUAGE_SYSTEM }
        context.leavingCheckDataStore.edit { prefs ->
            prefs[Keys.LANGUAGE_CODE] = clean
        }
        LeavingCheckWidgetProvider.requestUpdate(context)
    }

    suspend fun markOnboardingCompleted() {
        context.leavingCheckDataStore.edit { prefs ->
            prefs[Keys.HAS_COMPLETED_ONBOARDING] = true
        }
    }

    suspend fun setAutoUpdateCheckEnabled(enabled: Boolean) {
        context.leavingCheckDataStore.edit { prefs ->
            prefs[Keys.AUTO_UPDATE_CHECK_ENABLED] = enabled
        }
    }

    suspend fun recordUpdateCheckTimestamp(timestampMillis: Long = System.currentTimeMillis()) {
        context.leavingCheckDataStore.edit { prefs ->
            prefs[Keys.LAST_UPDATE_CHECK_TS] = timestampMillis
        }
    }

    suspend fun setDismissedUpdateVersion(versionName: String?) {
        context.leavingCheckDataStore.edit { prefs ->
            if (versionName.isNullOrBlank()) {
                prefs.remove(Keys.DISMISSED_UPDATE_VERSION)
            } else {
                prefs[Keys.DISMISSED_UPDATE_VERSION] = versionName.trim()
            }
        }
    }

    /**
     * Prüft alle aktiven Auto-Reset- & Zuhause-Wechsel-Regeln atomar:
     * 1. Täglicher Reset ab fester Uhrzeit (setzt alle Zuhause einmal pro Kalendertag zurück)
     * 2. Mehr-Zuhause-WLAN-Erkennung & individuelle Karenzzeit pro Zuhause:
     *    - Erkennt ein verbundenes Heim-WLAN und wechselt automatisch zu diesem Zuhause.
     *    - Für jedes Zuhause mit hinterlegten WLANs wird wasAwayFromWifi / leftWifiTimestamp getrennt geführt.
     *    - Erst bei Rückkehr ins jeweilige Heim-WLAN nach Ablauf der Karenzzeit wird ausschließlich
     *      dessen Checkliste zurückgesetzt.
     */
    suspend fun evaluateAutoResetRules(
        currentSsid: String?,
        nowMillis: Long = System.currentTimeMillis()
    ): WifiEvaluationOutcome {
        var resetEvent: AutoResetEvent? = null
        var switchedHomeName: String? = null
        val normalizedCurrent = sanitizeSsid(currentSsid)

        context.leavingCheckDataStore.edit { prefs ->
            val currentHomes = decodeHomes(prefs)
            var currentItems = decodeItems(prefs, currentHomes)
            var activeHomeId = resolveHomeId(prefs, currentHomes, null)

            // 1. Täglicher Uhrzeit-Reset (alle Zuhause)
            val dailyEnabled = prefs[Keys.DAILY_TIME_RESET_ENABLED] ?: false
            if (dailyEnabled) {
                val resetTime = prefs[Keys.DAILY_RESET_TIME] ?: "04:00"
                val todayKey = formatDateKey(nowMillis)
                val lastResetDate = prefs[Keys.LAST_DAILY_RESET_DATE]
                if (lastResetDate != todayKey && hasReachedTimeOfDay(nowMillis, resetTime)) {
                    currentItems = currentItems.map { it.copy(isChecked = false) }
                    prefs[Keys.LAST_DAILY_RESET_DATE] = todayKey
                    prefs[Keys.LAST_AUTO_RESET_TS] = nowMillis
                    resetEvent = AutoResetEvent.DailyScheduledTime
                }
            }

            // 2. Pro-Zuhause WLAN-Erkennung & Rückkehr-Reset mit Karenzzeit
            val matchedHome = normalizedCurrent?.let { ssid ->
                currentHomes.firstOrNull { it.matchesWifiSsid(ssid) }
            }

            if (matchedHome != null && matchedHome.id != activeHomeId) {
                activeHomeId = matchedHome.id
                switchedHomeName = matchedHome.name
            }

            val homeReturnEnabled = prefs[Keys.HOME_WIFI_RESET_ENABLED] ?: true
            val minAwayMinutes = (prefs[Keys.MIN_AWAY_MINUTES_FOR_RESET] ?: 10).coerceAtLeast(0)

            val updatedHomes = currentHomes.map { home ->
                if (home.wifiSsids.isEmpty()) {
                    home
                } else if (matchedHome != null && home.id == matchedHome.id) {
                    var lastResetTs = home.lastAutoResetTimestamp
                    if (home.wasAwayFromWifi && homeReturnEnabled) {
                        val leftTs = home.leftWifiTimestamp
                        val elapsedMinutes = if (leftTs != null) {
                            ((nowMillis - leftTs).coerceAtLeast(0L)) / 60_000L
                        } else {
                            Long.MAX_VALUE
                        }

                        if (minAwayMinutes == 0 || elapsedMinutes >= minAwayMinutes) {
                            currentItems = currentItems.map { item ->
                                if (item.homeId == home.id) item.copy(isChecked = false) else item
                            }
                            lastResetTs = nowMillis
                            prefs[Keys.LAST_AUTO_RESET_TS] = nowMillis
                            if (resetEvent == null) {
                                resetEvent = AutoResetEvent.HomeWifiReturn(home.name)
                            }
                        }
                    }
                    home.copy(
                        wasAwayFromWifi = false,
                        leftWifiTimestamp = null,
                        lastAutoResetTimestamp = lastResetTs
                    )
                } else {
                    home.copy(
                        wasAwayFromWifi = true,
                        leftWifiTimestamp = home.leftWifiTimestamp ?: nowMillis
                    )
                }
            }

            prefs[Keys.HOMES_JSON] = json.encodeToString(updatedHomes)
            prefs[Keys.ACTIVE_HOME_ID] = activeHomeId
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(currentItems)
        }

        if (resetEvent != null || switchedHomeName != null) {
            LeavingCheckWidgetProvider.requestUpdate(context)
        }
        return WifiEvaluationOutcome(
            resetEvent = resetEvent,
            switchedHomeName = switchedHomeName
        )
    }

    private suspend fun updateItems(transform: (List<CheckItem>) -> List<CheckItem>) {
        context.leavingCheckDataStore.edit { prefs ->
            val homes = decodeHomes(prefs)
            val updated = transform(decodeItems(prefs, homes))
            prefs[Keys.HOMES_JSON] = json.encodeToString(homes)
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updated)
        }
        LeavingCheckWidgetProvider.requestUpdate(context)
    }

    private fun decodeHomes(prefs: Preferences): List<HomeProfile> {
        val raw = prefs[Keys.HOMES_JSON]
        if (raw != null) {
            val parsed = runCatching { json.decodeFromString<List<HomeProfile>>(raw) }
                .getOrDefault(emptyList())
            if (parsed.isNotEmpty()) return parsed
        }

        // Nahtlose Migration einer bisherigen Einzel-Zuhause-Konfiguration
        val legacySsid = sanitizeSsid(prefs[Keys.LEGACY_HOME_WIFI_SSID])
        val legacyWasAway = prefs[Keys.LEGACY_WAS_AWAY_FROM_HOME_WIFI] ?: false
        val legacyLeftTs = prefs[Keys.LEGACY_LEFT_HOME_WIFI_TS]

        val strings = resolveStringsFor(prefs)
        return listOf(
            HomeProfile(
                id = DEFAULT_HOME_ID,
                shareKey = DEFAULT_HOME_SHARE_KEY,
                name = strings["defaults.home_name"],
                wifiSsids = listOfNotNull(legacySsid),
                wasAwayFromWifi = legacyWasAway,
                leftWifiTimestamp = legacyLeftTs
            )
        )
    }

    private fun resolveHomeId(
        prefs: Preferences,
        homes: List<HomeProfile>,
        explicitHomeId: String?
    ): String {
        if (explicitHomeId != null && homes.any { it.id == explicitHomeId }) {
            return explicitHomeId
        }
        val storedActive = prefs[Keys.ACTIVE_HOME_ID]
        if (storedActive != null && homes.any { it.id == storedActive }) {
            return storedActive
        }
        return homes.first().id
    }

    private fun decodeItems(prefs: Preferences, homes: List<HomeProfile>): List<CheckItem> {
        val validHomeIds = homes.map { it.id }.toSet()
        val fallbackHomeId = homes.first().id
        val raw = prefs[Keys.ITEMS_JSON]
        val list = when {
            raw != null -> runCatching { json.decodeFromString<List<CheckItem>>(raw) }
                .getOrDefault(emptyList())
            prefs[Keys.INITIALIZED] != true -> defaultStarterItemsForHome(fallbackHomeId, resolveStringsFor(prefs))
            else -> emptyList()
        }
        return list.map { item ->
            if (item.homeId in validHomeIds) item else item.copy(homeId = fallbackHomeId)
        }
    }

    private fun resolveStringsFor(prefs: Preferences): AppStrings {
        return localizationManager.getStrings(prefs[Keys.LANGUAGE_CODE])
    }

    private fun sanitizeSsid(ssid: String?): String? {
        return ssid?.trim()?.removeSurrounding("\"")?.takeIf {
            it.isNotEmpty() && !it.equals("<unknown ssid>", ignoreCase = true)
        }
    }

    private fun nextAutoNfcNumber(items: List<CheckItem>, prefix: String): Int {
        val knownPrefixes = setOf(prefix, "NFC-Check #", "NFC Check #")
        val maxExisting = items.mapNotNull { item ->
            val matched = knownPrefixes.firstOrNull { item.title.startsWith(it) }
            matched?.let { item.title.removePrefix(it).toIntOrNull() }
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

    private fun matchesTagField(tagValue: String, localValue: String): Boolean {
        val cleanTag = tagValue.replace("|", " ").replace("\n", " ").trim()
        val cleanLocal = localValue.replace("|", " ").replace("\n", " ").trim()
        if (cleanTag == cleanLocal) return true
        // NTAG213 137-byte limit may truncate very long titles or home names on write
        return cleanLocal.length > cleanTag.length &&
            cleanTag.length >= 6 &&
            cleanLocal.startsWith(cleanTag)
    }

    private fun defaultStarterItemsForHome(homeId: String, strings: AppStrings): List<CheckItem> = listOf(
        CheckItem(homeId = homeId, title = strings["defaults.starter_1"]),
        CheckItem(homeId = homeId, title = strings["defaults.starter_2"]),
        CheckItem(homeId = homeId, title = strings["defaults.starter_3"]),
        CheckItem(homeId = homeId, title = strings["defaults.starter_4"])
    )
}
