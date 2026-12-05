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
import com.leavingcheck.app.wifi.WifiSsidReader
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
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
        val outdatedTagFormat: Boolean = false,
        val outdatedTagHomeName: String? = null,
        val outdatedTagItemTitle: String? = null,
        val outdatedTagWifiSsid: String? = null,
        val wifiUpdateNeeded: Boolean = false,
        val syncedNamesFromTag: Boolean = false
    ) : NfcScanResult

    data class CreatedFromSharedTag(
        val item: CheckItem,
        val home: HomeProfile,
        val createdHome: Boolean,
        val switchedHome: Boolean,
        val importedWifiSsid: String? = null
    ) : NfcScanResult

    data class CreatedNew(
        val item: CheckItem,
        val home: HomeProfile,
        val detectedWifiSsid: String? = null
    ) : NfcScanResult

    data class NeedsUnknownTagSetup(
        val tagUidHex: String,
        val tagDetails: NfcTagDetails? = null,
        val detectedWifiSsid: String? = null,
        val wifiMatchedHome: HomeProfile? = null,
        val autoSelectedHome: HomeProfile? = null
    ) : NfcScanResult
}

data class WifiSaveOutcome(
    val added: Boolean,
    val markedTagCount: Int = 0
)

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
        val PERMISSION_PROMPT_STAGE = intPreferencesKey("permission_prompt_stage")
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
            permissionPromptStage = (prefs[Keys.PERMISSION_PROMPT_STAGE]
                ?: PERMISSION_PROMPT_STAGE_NOT_SHOWN)
                .coerceIn(PERMISSION_PROMPT_STAGE_NOT_SHOWN, PERMISSION_PROMPT_STAGE_COMPLETED),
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

    /**
     * Ensures every local home has a unique random shareKey (never the legacy shared "home0001"
     * default) and flags existing linked NFC tags on migrated homes for a one-time v3 rewrite.
     */
    suspend fun ensureUniqueHomeShareKeys() {
        context.leavingCheckDataStore.edit { prefs ->
            val rawHomes = prefs[Keys.HOMES_JSON]
            val currentHomes = decodeHomes(prefs)
            val needsPersistence = rawHomes == null || currentHomes.any { isLegacySharedHomeKey(it.shareKey) }
            if (!needsPersistence) return@edit

            val migratedHomeIds = mutableSetOf<String>()
            val migratedHomes = currentHomes.map { home ->
                if (isLegacySharedHomeKey(home.shareKey)) {
                    migratedHomeIds.add(home.id)
                    home.copy(shareKey = generateHomeShareKey())
                } else {
                    home
                }
            }
            prefs[Keys.HOMES_JSON] = json.encodeToString(migratedHomes)
            if (prefs[Keys.ACTIVE_HOME_ID] == null) {
                prefs[Keys.ACTIVE_HOME_ID] = migratedHomes.first().id
            }
            if (migratedHomeIds.isNotEmpty()) {
                val updatedItems = decodeItems(prefs, currentHomes).map { item ->
                    if (item.homeId in migratedHomeIds && !item.nfcTagUid.isNullOrBlank()) {
                        item.copy(needsTagRewrite = true, tagWifiOmittedForSpace = false)
                    } else {
                        item
                    }
                }
                prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
            }
        }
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

    suspend fun addWifiSsidToHome(homeId: String, rawSsid: String): WifiSaveOutcome {
        val cleanSsid = sanitizeSsid(rawSsid) ?: return WifiSaveOutcome(added = false)
        var added = false
        var markedTagCount = 0
        context.leavingCheckDataStore.edit { prefs ->
            val homes = decodeHomes(prefs)
            val targetHome = homes.firstOrNull { it.id == homeId } ?: return@edit
            val oldPrimary = targetHome.primaryWifiSsid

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
            val newPrimary = updatedHomes.first { it.id == homeId }.primaryWifiSsid
            prefs[Keys.HOMES_JSON] = json.encodeToString(updatedHomes)

            if (oldPrimary == null || !oldPrimary.equals(newPrimary, ignoreCase = true)) {
                val updatedItems = decodeItems(prefs, homes).map { item ->
                    if (item.homeId == homeId && !item.nfcTagUid.isNullOrBlank()) {
                        markedTagCount++
                        item.copy(needsTagRewrite = true, tagWifiOmittedForSpace = false)
                    } else {
                        item
                    }
                }
                prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
            }
            added = true
        }
        return WifiSaveOutcome(added = added, markedTagCount = markedTagCount)
    }

    suspend fun removeWifiSsidFromHome(homeId: String, ssid: String) {
        val cleanSsid = sanitizeSsid(ssid) ?: return
        context.leavingCheckDataStore.edit { prefs ->
            val currentHomes = decodeHomes(prefs)
            val targetHome = currentHomes.firstOrNull { it.id == homeId }
            val oldPrimary = targetHome?.primaryWifiSsid

            val updatedHomes = currentHomes.map { home ->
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

            val newPrimary = updatedHomes.firstOrNull { it.id == homeId }?.primaryWifiSsid
            if (oldPrimary != null && !oldPrimary.equals(newPrimary, ignoreCase = true)) {
                val updatedItems = decodeItems(prefs, currentHomes).map { item ->
                    if (item.homeId == homeId && !item.nfcTagUid.isNullOrBlank()) {
                        item.copy(needsTagRewrite = true, tagWifiOmittedForSpace = false)
                    } else {
                        item
                    }
                }
                prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
            }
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
                    item.copy(
                        nfcTagUid = null,
                        needsTagRewrite = false,
                        tagWifiOmittedForSpace = false,
                        tagDetails = null
                    )
                } else {
                    item
                }
            }
        }
    }

    suspend fun linkNfcTagToItem(
        itemId: String,
        rawUid: String?,
        wifiOmittedForSpace: Boolean = false,
        tagDetails: NfcTagDetails? = null
    ) {
        val normalizedUid = rawUid?.trim()?.uppercase()?.takeIf { it.isNotEmpty() }
        updateItems { list ->
            list.map { item ->
                when {
                    item.id == itemId -> item.copy(
                        nfcTagUid = normalizedUid ?: item.nfcTagUid,
                        needsTagRewrite = false,
                        tagWifiOmittedForSpace = wifiOmittedForSpace,
                        tagDetails = tagDetails ?: item.tagDetails
                    )
                    normalizedUid != null && item.nfcTagUid.equals(normalizedUid, ignoreCase = true) ->
                        item.copy(
                            nfcTagUid = null,
                            needsTagRewrite = false,
                            tagWifiOmittedForSpace = false,
                            tagDetails = null
                        )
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
        payload: LeavingCheckNfcPayload? = null,
        tagDetails: NfcTagDetails? = null
    ): NfcScanResult? {
        val normalizedUid = rawUid?.trim()?.uppercase()?.takeIf { it.isNotEmpty() }
        val itemIdOrPrefix = payload?.itemIdOrPrefix?.trim()?.takeIf { it.isNotEmpty() }
        val payloadHomeKey = payload?.homeShareKey?.trim()?.lowercase()?.takeIf { it.isNotEmpty() }
        val payloadHomeName = payload?.homeName?.trim()?.takeIf { it.isNotEmpty() }
        val payloadItemTitle = payload?.itemTitle?.trim()?.takeIf { it.isNotEmpty() }
        val payloadWifiSsid = sanitizeSsid(payload?.wifiSsid)

        if (normalizedUid == null && itemIdOrPrefix == null && payloadItemTitle == null) return null

        val now = System.currentTimeMillis()
        var result: NfcScanResult? = null

        context.leavingCheckDataStore.edit { prefs ->
            // 0. Ensure local homes never carry the legacy colliding "home0001" shareKey
            val rawHomes = decodeHomes(prefs)
            val migratedHomeIds = mutableSetOf<String>()
            val currentHomes = rawHomes.map { home ->
                if (isLegacySharedHomeKey(home.shareKey)) {
                    migratedHomeIds.add(home.id)
                    home.copy(shareKey = generateHomeShareKey())
                } else {
                    home
                }
            }
            val currentActiveId = resolveHomeId(prefs, currentHomes, null)
            val currentItems = decodeItems(prefs, currentHomes).map { item ->
                if (item.homeId in migratedHomeIds && !item.nfcTagUid.isNullOrBlank()) {
                    item.copy(needsTagRewrite = true, tagWifiOmittedForSpace = false)
                } else {
                    item
                }
            }

            // 1. Check direct hits against already-known local items (ID prefix or hardware UID)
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

            // 2. Resolve target home safely (unique shareKey NEVER collides with own default home!)
            var updatedHomes = currentHomes
            var createdNewHome = false
            var importedWifiSsid: String? = null
            val hasUniquePayloadKey = payloadHomeKey != null && !isLegacySharedHomeKey(payloadHomeKey)

            fun canClaimWifiForNewHome(ssid: String?): Boolean {
                if (ssid == null) return false
                return currentHomes.none { it.matchesWifiSsid(ssid) }
            }

            fun createNewSharedHome(shareKey: String, baseName: String): HomeProfile {
                val safeName = disambiguateHomeName(baseName, payloadWifiSsid, currentHomes)
                val wifiList = if (canClaimWifiForNewHome(payloadWifiSsid)) {
                    importedWifiSsid = payloadWifiSsid
                    listOf(payloadWifiSsid!!)
                } else {
                    emptyList()
                }
                return HomeProfile(
                    shareKey = shareKey,
                    name = safeName,
                    wifiSsids = wifiList
                ).also { created ->
                    updatedHomes = currentHomes + created
                    createdNewHome = true
                }
            }

            val resolvedHome: HomeProfile = when {
                hasUniquePayloadKey -> {
                    val byKey = currentHomes.firstOrNull {
                        it.shareKey.equals(payloadHomeKey, ignoreCase = true)
                    }
                    // Only match by local item ID prefix (NOT raw UID!), so a foreign tag that
                    // was previously mis-scanned as UID-only in our own home still creates its
                    // own new home instead of colliding with our apartment!
                    val byLocalItemId = existingById?.let { matched ->
                        currentHomes.firstOrNull { it.id == matched.homeId }
                    }
                    val byWifi = payloadWifiSsid?.let { ssid ->
                        currentHomes.firstOrNull { it.matchesWifiSsid(ssid) }
                    }
                    when {
                        byKey != null -> byKey
                        byLocalItemId != null -> byLocalItemId
                        byWifi != null -> {
                            val synced = byWifi.copy(shareKey = payloadHomeKey!!)
                            updatedHomes = currentHomes.map { if (it.id == byWifi.id) synced else it }
                            synced
                        }
                        payloadHomeName != null -> createNewSharedHome(
                            shareKey = payloadHomeKey!!,
                            baseName = payloadHomeName
                        )
                        else -> currentHomes.first { it.id == currentActiveId }
                    }
                }

                // Legacy v2 tag written with colliding "home0001" key
                payloadHomeKey != null -> {
                    val byLocalItem = (existingById ?: existingByUid)?.let { matched ->
                        currentHomes.firstOrNull { it.id == matched.homeId }
                    }
                    val byNonDefaultName = payloadHomeName?.let { name ->
                        currentHomes.firstOrNull {
                            it.id != DEFAULT_HOME_ID && it.name.equals(name, ignoreCase = true)
                        }
                    }
                    when {
                        byLocalItem != null -> byLocalItem
                        byNonDefaultName != null -> byNonDefaultName
                        payloadHomeName != null -> createNewSharedHome(
                            shareKey = generateHomeShareKey(),
                            baseName = payloadHomeName
                        )
                        else -> currentHomes.first { it.id == currentActiveId }
                    }
                }

                payloadHomeName != null -> {
                    val byLocalItem = (existingById ?: existingByUid)?.let { matched ->
                        currentHomes.firstOrNull { it.id == matched.homeId }
                    }
                    byLocalItem
                        ?: currentHomes.firstOrNull {
                            it.id != DEFAULT_HOME_ID && it.name.equals(payloadHomeName, ignoreCase = true)
                        }
                        ?: createNewSharedHome(
                            shareKey = generateHomeShareKey(),
                            baseName = payloadHomeName
                        )
                }

                existingById != null -> currentHomes.firstOrNull { it.id == existingById.homeId }
                    ?: currentHomes.first { it.id == currentActiveId }

                existingByUid != null -> currentHomes.firstOrNull { it.id == existingByUid.homeId }
                    ?: currentHomes.first { it.id == currentActiveId }

                else -> currentHomes.first { it.id == currentActiveId }
            }

            // 3. Resolve target check item inside resolvedHome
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
                var outdatedFormat = false
                var outdatedHomeName: String? = null
                var outdatedItemTitle: String? = null
                var outdatedWifiSsid: String? = null
                var wifiUpdateNeeded = false
                var syncedFromTag = false

                val isLegacyTag = payload == null ||
                    payload.version < 3 ||
                    isLegacySharedHomeKey(payload.homeShareKey) ||
                    !resolvedHome.shareKey.equals(payload.homeShareKey, ignoreCase = true)

                if (payload != null && payload.version >= 2) {
                    val homeNameDiffers = payloadHomeName != null &&
                        !matchesTagField(payloadHomeName, resolvedHome.name)
                    val itemTitleDiffers = payloadItemTitle != null &&
                        !matchesTagField(payloadItemTitle, existingItem.title)

                    val tagHomeIsKnownOld = payloadHomeName != null &&
                        resolvedHome.previousNames.any { matchesTagField(payloadHomeName, it) }
                    val tagItemIsKnownOld = payloadItemTitle != null &&
                        existingItem.previousTitles.any { matchesTagField(payloadItemTitle, it) }

                    // Automatically import home Wi-Fi from a v3 tag if local home doesn't have it yet
                    if (payload.version >= 3 &&
                        payloadWifiSsid != null &&
                        !finalHome.matchesWifiSsid(payloadWifiSsid) &&
                        !existingItem.needsTagRewrite &&
                        updatedHomes.none { it.matchesWifiSsid(payloadWifiSsid) }
                    ) {
                        finalHome = finalHome.copy(wifiSsids = finalHome.wifiSsids + payloadWifiSsid)
                        updatedHomes = updatedHomes.map { h ->
                            if (h.id == finalHome.id) finalHome else h
                        }
                        syncedFromTag = true
                    }

                    val localPrimaryWifi = finalHome.primaryWifiSsid
                    val wifiDiffersOnTag = if (payload.version >= 3) {
                        if (localPrimaryWifi != null) {
                            !localPrimaryWifi.equals(payloadWifiSsid, ignoreCase = true) &&
                                !(payloadWifiSsid == null && existingItem.tagWifiOmittedForSpace && !existingItem.needsTagRewrite)
                        } else {
                            payloadWifiSsid != null
                        }
                    } else {
                        localPrimaryWifi != null
                    }

                    if (isLegacyTag) {
                        // Old v2 / colliding home0001 tag -> check off AND prompt upgrade to v3
                        finalNeedsRewrite = true
                        outdatedFormat = true
                        outdatedHomeName = if (homeNameDiffers) payloadHomeName else null
                        outdatedItemTitle = if (itemTitleDiffers) payloadItemTitle else null
                        if (localPrimaryWifi != null) {
                            wifiUpdateNeeded = true
                            outdatedWifiSsid = null
                        }
                    } else if (!homeNameDiffers && !itemTitleDiffers && !wifiDiffersOnTag) {
                        // Up-to-date v3 tag
                        finalNeedsRewrite = false
                    } else if (existingItem.needsTagRewrite || tagHomeIsKnownOld || tagItemIsKnownOld) {
                        // Local rename or Wi-Fi update is newer -> check off AND prompt rewrite
                        finalNeedsRewrite = true
                        outdatedHomeName = if (homeNameDiffers) payloadHomeName else null
                        outdatedItemTitle = if (itemTitleDiffers) payloadItemTitle else null
                        if (wifiDiffersOnTag) {
                            wifiUpdateNeeded = true
                            outdatedWifiSsid = payloadWifiSsid
                        }
                    } else {
                        // Tag was updated on another device -> automatically adopt new local names
                        if (homeNameDiffers && payloadHomeName != null) {
                            val nextPrevHomes = (listOf(finalHome.name) + finalHome.previousNames)
                                .map { it.trim() }
                                .filter { it.isNotEmpty() && it != payloadHomeName }
                                .distinct()
                                .take(6)
                            finalHome = finalHome.copy(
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
                } else {
                    // Legacy v1 or UID-only tag -> check off AND prompt upgrade to v3
                    finalNeedsRewrite = true
                    outdatedFormat = true
                    if (finalHome.primaryWifiSsid != null) {
                        wifiUpdateNeeded = true
                        outdatedWifiSsid = null
                    }
                }

                val updated = existingItem.copy(
                    title = finalTitle,
                    previousTitles = finalPreviousTitles,
                    isChecked = true,
                    lastCheckedTimestamp = now,
                    nfcTagUid = normalizedUid ?: existingItem.nfcTagUid,
                    needsTagRewrite = finalNeedsRewrite,
                    tagDetails = tagDetails ?: existingItem.tagDetails
                )
                result = NfcScanResult.CheckedExisting(
                    item = updated,
                    home = finalHome,
                    switchedHome = switchedHome,
                    needsTagRewrite = finalNeedsRewrite,
                    outdatedTagFormat = outdatedFormat,
                    outdatedTagHomeName = outdatedHomeName,
                    outdatedTagItemTitle = outdatedItemTitle,
                    outdatedTagWifiSsid = outdatedWifiSsid,
                    wifiUpdateNeeded = wifiUpdateNeeded,
                    syncedNamesFromTag = syncedFromTag
                )
                currentItems.map { item ->
                    when {
                        item.id == existingItem.id -> updated
                        normalizedUid != null && item.nfcTagUid.equals(normalizedUid, ignoreCase = true) ->
                            item.copy(
                                nfcTagUid = null,
                                needsTagRewrite = false,
                                tagWifiOmittedForSpace = false,
                                tagDetails = null
                            )
                        else -> item
                    }
                }
            } else if (payload != null && payload.version >= 2 && payloadItemTitle != null) {
                // Offline sharing from another phone/apartment: create home (+ Wi-Fi) & check item!
                // If an existing home matched via shareKey and this v3 tag carries its Wi-Fi, adopt it too
                var finalHome = resolvedHome
                if (!createdNewHome &&
                    payload.version >= 3 &&
                    payloadWifiSsid != null &&
                    !finalHome.matchesWifiSsid(payloadWifiSsid) &&
                    updatedHomes.none { it.matchesWifiSsid(payloadWifiSsid) }
                ) {
                    finalHome = finalHome.copy(wifiSsids = finalHome.wifiSsids + payloadWifiSsid)
                    updatedHomes = updatedHomes.map { h -> if (h.id == finalHome.id) finalHome else h }
                    importedWifiSsid = payloadWifiSsid
                }

                val created = CheckItem(
                    homeId = finalHome.id,
                    title = payloadItemTitle,
                    nfcTagUid = normalizedUid,
                    tagDetails = tagDetails,
                    isChecked = true,
                    lastCheckedTimestamp = now
                )
                result = NfcScanResult.CreatedFromSharedTag(
                    item = created,
                    home = finalHome,
                    createdHome = createdNewHome,
                    switchedHome = switchedHome,
                    importedWifiSsid = importedWifiSsid
                )
                val cleaned = if (normalizedUid != null) {
                    currentItems.mapNotNull { item ->
                        if (item.nfcTagUid.equals(normalizedUid, ignoreCase = true)) {
                            // If this UID was previously auto-created as a blank "NFC-Check #..."
                            // in another home, drop the stray placeholder instead of leaving a ghost item
                            val isAutoPlaceholder =
                                item.title.startsWith("NFC-Check #") || item.title.startsWith("NFC Check #")
                            if (isAutoPlaceholder && item.homeId != finalHome.id) {
                                null
                            } else {
                                item.copy(
                                    nfcTagUid = null,
                                    needsTagRewrite = false,
                                    tagWifiOmittedForSpace = false,
                                    tagDetails = null
                                )
                            }
                        } else {
                            item
                        }
                    }
                } else {
                    currentItems
                }
                cleaned + created
            } else if (normalizedUid != null) {
                // Unknown NFC tag: inspect current Wi-Fi to determine which home the user is in
                val currentWifiSsid = sanitizeSsid(WifiSsidReader.readCurrentSsid(context))
                val wifiMatchedHome = currentWifiSsid?.let { ssid ->
                    updatedHomes.firstOrNull { it.matchesWifiSsid(ssid) }
                }
                val resolvedUnknownTargetHome = wifiMatchedHome ?: updatedHomes.singleOrNull()

                if (resolvedUnknownTargetHome != null) {
                    val hasUntaggedCheckpoint = currentItems.any {
                        it.homeId == resolvedUnknownTargetHome.id && it.nfcTagUid.isNullOrBlank()
                    }
                    if (hasUntaggedCheckpoint) {
                        result = NfcScanResult.NeedsUnknownTagSetup(
                            tagUidHex = normalizedUid,
                            tagDetails = tagDetails,
                            detectedWifiSsid = currentWifiSsid,
                            wifiMatchedHome = wifiMatchedHome,
                            autoSelectedHome = resolvedUnknownTargetHome
                        )
                        currentItems
                    } else {
                        // All checkpoints in target home already have a tag (or none exist):
                        // directly create a new unchecked checkpoint and link the UID
                        val strings = resolveStringsFor(prefs)
                        val prefix = strings["defaults.nfc_auto_prefix"]
                        val nextIndex = nextAutoNfcNumber(
                            currentItems.filter { it.homeId == resolvedUnknownTargetHome.id },
                            prefix
                        )
                        val created = CheckItem(
                            homeId = resolvedUnknownTargetHome.id,
                            title = "$prefix$nextIndex",
                            nfcTagUid = normalizedUid,
                            needsTagRewrite = true,
                            tagDetails = tagDetails,
                            isChecked = false,
                            lastCheckedTimestamp = null
                        )
                        result = NfcScanResult.CreatedNew(
                            item = created,
                            home = resolvedUnknownTargetHome,
                            detectedWifiSsid = currentWifiSsid
                        )
                        currentItems + created
                    }
                } else {
                    // Wi-Fi did not match any saved home and multiple homes exist -> ask user explicitly
                    result = NfcScanResult.NeedsUnknownTagSetup(
                        tagUidHex = normalizedUid,
                        tagDetails = tagDetails,
                        detectedWifiSsid = currentWifiSsid,
                        wifiMatchedHome = null,
                        autoSelectedHome = null
                    )
                    currentItems
                }
            } else {
                currentItems
            }

            val nextActiveHomeId = when (val r = result) {
                is NfcScanResult.CreatedNew -> r.home.id
                is NfcScanResult.NeedsUnknownTagSetup -> currentActiveId
                else -> resolvedHome.id
            }

            prefs[Keys.HOMES_JSON] = json.encodeToString(updatedHomes)
            prefs[Keys.ACTIVE_HOME_ID] = nextActiveHomeId
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
        }

        if (result != null && result !is NfcScanResult.NeedsUnknownTagSetup) {
            LeavingCheckWidgetProvider.requestUpdate(context)
        }
        return result
    }

    suspend fun linkUnknownTagToExistingItem(
        itemId: String,
        rawUid: String,
        tagDetails: NfcTagDetails? = null
    ): Pair<CheckItem, HomeProfile>? {
        val normalizedUid = rawUid.trim().uppercase().takeIf { it.isNotEmpty() } ?: return null
        var linkedResult: Pair<CheckItem, HomeProfile>? = null

        context.leavingCheckDataStore.edit { prefs ->
            val currentHomes = decodeHomes(prefs)
            val currentItems = decodeItems(prefs, currentHomes)
            val targetItem = currentItems.firstOrNull { it.id == itemId } ?: return@edit
            val targetHome = currentHomes.firstOrNull { it.id == targetItem.homeId } ?: currentHomes.first()

            val updatedTarget = targetItem.copy(
                nfcTagUid = normalizedUid,
                needsTagRewrite = true,
                tagWifiOmittedForSpace = false,
                tagDetails = tagDetails ?: targetItem.tagDetails
            )

            val updatedItems = currentItems.map { item ->
                when {
                    item.id == itemId -> updatedTarget
                    item.nfcTagUid.equals(normalizedUid, ignoreCase = true) -> item.copy(
                        nfcTagUid = null,
                        needsTagRewrite = false,
                        tagWifiOmittedForSpace = false,
                        tagDetails = null
                    )
                    else -> item
                }
            }

            prefs[Keys.ACTIVE_HOME_ID] = targetHome.id
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(updatedItems)
            linkedResult = updatedTarget to targetHome
        }

        if (linkedResult != null) {
            LeavingCheckWidgetProvider.requestUpdate(context)
        }
        return linkedResult
    }

    suspend fun createItemForUnknownTag(
        homeId: String,
        title: String?,
        rawUid: String,
        tagDetails: NfcTagDetails? = null
    ): Pair<CheckItem, HomeProfile>? {
        val normalizedUid = rawUid.trim().uppercase().takeIf { it.isNotEmpty() } ?: return null
        var createdResult: Pair<CheckItem, HomeProfile>? = null

        context.leavingCheckDataStore.edit { prefs ->
            val currentHomes = decodeHomes(prefs)
            val targetHome = currentHomes.firstOrNull { it.id == homeId } ?: currentHomes.first()
            val currentItems = decodeItems(prefs, currentHomes)
            val strings = resolveStringsFor(prefs)
            val prefix = strings["defaults.nfc_auto_prefix"]
            val resolvedTitle = title?.trim()?.takeIf { it.isNotEmpty() } ?: run {
                val nextIndex = nextAutoNfcNumber(
                    currentItems.filter { it.homeId == targetHome.id },
                    prefix
                )
                "$prefix$nextIndex"
            }

            val created = CheckItem(
                homeId = targetHome.id,
                title = resolvedTitle,
                nfcTagUid = normalizedUid,
                needsTagRewrite = true,
                tagDetails = tagDetails,
                isChecked = false,
                lastCheckedTimestamp = null
            )

            val cleaned = currentItems.map { item ->
                if (item.nfcTagUid.equals(normalizedUid, ignoreCase = true)) {
                    item.copy(
                        nfcTagUid = null,
                        needsTagRewrite = false,
                        tagWifiOmittedForSpace = false,
                        tagDetails = null
                    )
                } else {
                    item
                }
            }

            prefs[Keys.ACTIVE_HOME_ID] = targetHome.id
            prefs[Keys.INITIALIZED] = true
            prefs[Keys.ITEMS_JSON] = json.encodeToString(cleaned + created)
            createdResult = created to targetHome
        }

        if (createdResult != null) {
            LeavingCheckWidgetProvider.requestUpdate(context)
        }
        return createdResult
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

    suspend fun setPermissionPromptStage(stage: Int) {
        val clamped = stage.coerceIn(
            PERMISSION_PROMPT_STAGE_NOT_SHOWN,
            PERMISSION_PROMPT_STAGE_COMPLETED
        )
        context.leavingCheckDataStore.edit { prefs ->
            prefs[Keys.PERMISSION_PROMPT_STAGE] = clamped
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

    suspend fun createBackupSnapshot(appVersion: String): LeavingCheckBackup {
        val current = dataFlow.first()
        val cleanHomes = current.homes.map { home ->
            home.copy(
                shareKey = if (isLegacySharedHomeKey(home.shareKey)) {
                    generateHomeShareKey()
                } else {
                    home.shareKey
                },
                wasAwayFromWifi = false,
                leftWifiTimestamp = null,
                lastAutoResetTimestamp = null
            )
        }
        val settingsSnapshot = BackupSettingsSnapshot(
            activeHomeId = current.settings.activeHomeId,
            homeWifiResetEnabled = current.settings.homeWifiResetEnabled,
            minAwayMinutesForReset = current.settings.minAwayMinutesForReset,
            dailyTimeResetEnabled = current.settings.dailyTimeResetEnabled,
            dailyResetTime = current.settings.dailyResetTime,
            themeMode = current.settings.themeMode.name,
            languageCode = current.settings.languageCode,
            autoUpdateCheckEnabled = current.settings.autoUpdateCheckEnabled
        )
        return LeavingCheckBackup(
            format = BACKUP_FORMAT_ID,
            schemaVersion = BACKUP_SCHEMA_VERSION,
            exportedAt = System.currentTimeMillis(),
            appVersion = appVersion,
            homes = cleanHomes,
            items = current.items,
            settings = settingsSnapshot
        )
    }

    suspend fun importBackup(
        backup: LeavingCheckBackup,
        mode: BackupImportMode,
        applySettingsOnMerge: Boolean = false
    ): BackupImportOutcome {
        var outcome = BackupImportOutcome(
            mode = mode,
            totalHomes = backup.homes.size,
            totalItems = backup.items.size,
            addedHomes = 0,
            addedItems = 0
        )

        context.leavingCheckDataStore.edit { prefs ->
            when (mode) {
                BackupImportMode.REPLACE -> {
                    val cleanHomes = backup.homes.map { home ->
                        home.copy(
                            shareKey = if (isLegacySharedHomeKey(home.shareKey)) {
                                generateHomeShareKey()
                            } else {
                                home.shareKey
                            },
                            wasAwayFromWifi = false,
                            leftWifiTimestamp = null,
                            lastAutoResetTimestamp = null
                        )
                    }
                    val validHomeIds = cleanHomes.map { it.id }.toSet()
                    val fallbackHomeId = cleanHomes.first().id
                    val cleanItems = deduplicateNfcUids(
                        backup.items.map { item ->
                            if (item.homeId in validHomeIds) item else item.copy(homeId = fallbackHomeId)
                        }
                    )
                    val resolvedActiveHomeId = backup.settings.activeHomeId
                        .takeIf { it in validHomeIds }
                        ?: fallbackHomeId

                    prefs[Keys.HOMES_JSON] = json.encodeToString(cleanHomes)
                    prefs[Keys.ITEMS_JSON] = json.encodeToString(cleanItems)
                    prefs[Keys.ACTIVE_HOME_ID] = resolvedActiveHomeId
                    prefs[Keys.INITIALIZED] = true
                    prefs[Keys.HAS_COMPLETED_ONBOARDING] = true
                    applyPortableSettings(prefs, backup.settings)
                    prefs.remove(Keys.LAST_DAILY_RESET_DATE)
                    prefs.remove(Keys.LAST_AUTO_RESET_TS)
                    prefs.remove(Keys.DISMISSED_UPDATE_VERSION)

                    outcome = BackupImportOutcome(
                        mode = mode,
                        totalHomes = cleanHomes.size,
                        totalItems = cleanItems.size,
                        addedHomes = cleanHomes.size,
                        addedItems = cleanItems.size
                    )
                }

                BackupImportMode.MERGE -> {
                    val existingHomes = decodeHomes(prefs).toMutableList()
                    val existingItems = decodeItems(prefs, existingHomes).toMutableList()
                    val importedHomeIdToLocal = mutableMapOf<String, String>()
                    var addedHomesCount = 0
                    var addedItemsCount = 0

                    for (importedHome in backup.homes) {
                        val importedKey = importedHome.shareKey.takeIf { !isLegacySharedHomeKey(it) }
                        val matchIndex = existingHomes.indexOfFirst { local ->
                            (importedKey != null && local.shareKey.equals(importedKey, ignoreCase = true)) ||
                                importedHome.wifiSsids.any { ssid -> local.matchesWifiSsid(ssid) } ||
                                local.id == importedHome.id
                        }

                        if (matchIndex >= 0) {
                            val localHome = existingHomes[matchIndex]
                            val otherHomesWifis = existingHomes
                                .filterIndexed { idx, _ -> idx != matchIndex }
                                .flatMap { it.wifiSsids }
                                .map { it.trim().lowercase(Locale.ROOT) }
                                .toSet()

                            val mergedWifis = localHome.wifiSsids.toMutableList()
                            for (ssid in importedHome.wifiSsids) {
                                val clean = sanitizeSsid(ssid) ?: continue
                                val lower = clean.lowercase(Locale.ROOT)
                                if (lower !in otherHomesWifis &&
                                    mergedWifis.none { it.equals(clean, ignoreCase = true) }
                                ) {
                                    mergedWifis.add(clean)
                                }
                            }
                            val mergedPrevNames = (localHome.previousNames + importedHome.previousNames)
                                .map { it.trim() }
                                .filter { it.isNotEmpty() && it != localHome.name }
                                .distinct()
                                .take(6)

                            existingHomes[matchIndex] = localHome.copy(
                                wifiSsids = mergedWifis,
                                previousNames = mergedPrevNames
                            )
                            importedHomeIdToLocal[importedHome.id] = localHome.id
                        } else {
                            val takenWifis = existingHomes
                                .flatMap { it.wifiSsids }
                                .map { it.trim().lowercase(Locale.ROOT) }
                                .toSet()
                            val safeWifis = importedHome.wifiSsids
                                .mapNotNull { sanitizeSsid(it) }
                                .filter { it.lowercase(Locale.ROOT) !in takenWifis }

                            val safeName = disambiguateHomeName(
                                baseName = importedHome.name,
                                wifiSsid = safeWifis.firstOrNull(),
                                existingHomes = existingHomes
                            )
                            val safeId = if (existingHomes.any { it.id == importedHome.id }) {
                                java.util.UUID.randomUUID().toString()
                            } else {
                                importedHome.id
                            }
                            val created = importedHome.copy(
                                id = safeId,
                                shareKey = importedKey ?: generateHomeShareKey(),
                                name = safeName,
                                wifiSsids = safeWifis,
                                wasAwayFromWifi = false,
                                leftWifiTimestamp = null,
                                lastAutoResetTimestamp = null
                            )
                            existingHomes.add(created)
                            importedHomeIdToLocal[importedHome.id] = created.id
                            addedHomesCount++
                        }
                    }

                    val fallbackHomeId = existingHomes.first().id
                    for (importedItem in backup.items) {
                        val targetHomeId = importedHomeIdToLocal[importedItem.homeId] ?: fallbackHomeId
                        val importedUid = importedItem.nfcTagUid?.trim()?.uppercase(Locale.ROOT)
                            ?.takeIf { it.isNotEmpty() }

                        val matchIndex = existingItems.indexOfFirst { local ->
                            local.homeId == targetHomeId && (
                                local.id == importedItem.id ||
                                    (importedUid != null && local.nfcTagUid.equals(importedUid, ignoreCase = true)) ||
                                    local.title.equals(importedItem.title, ignoreCase = true)
                                )
                        }

                        if (matchIndex >= 0) {
                            val localItem = existingItems[matchIndex]
                            val resolvedUid = localItem.nfcTagUid ?: importedUid
                            if (localItem.nfcTagUid == null && importedUid != null) {
                                // Ensure no other item holds this NFC UID
                                for (i in existingItems.indices) {
                                    if (i != matchIndex && existingItems[i].nfcTagUid.equals(importedUid, ignoreCase = true)) {
                                        existingItems[i] = existingItems[i].copy(
                                            nfcTagUid = null,
                                            needsTagRewrite = false,
                                            tagWifiOmittedForSpace = false
                                        )
                                    }
                                }
                            }
                            val mergedPrevTitles = (localItem.previousTitles + importedItem.previousTitles)
                                .map { it.trim() }
                                .filter { it.isNotEmpty() && it != localItem.title }
                                .distinct()
                                .take(6)
                            val newestTimestamp = listOfNotNull(
                                localItem.lastCheckedTimestamp,
                                importedItem.lastCheckedTimestamp
                            ).maxOrNull()

                            existingItems[matchIndex] = localItem.copy(
                                nfcTagUid = resolvedUid,
                                tagDetails = localItem.tagDetails ?: importedItem.tagDetails,
                                previousTitles = mergedPrevTitles,
                                lastCheckedTimestamp = newestTimestamp
                            )
                        } else {
                            if (importedUid != null) {
                                for (i in existingItems.indices) {
                                    if (existingItems[i].nfcTagUid.equals(importedUid, ignoreCase = true)) {
                                        existingItems[i] = existingItems[i].copy(
                                            nfcTagUid = null,
                                            needsTagRewrite = false,
                                            tagWifiOmittedForSpace = false,
                                            tagDetails = null
                                        )
                                    }
                                }
                            }
                            val safeItemId = if (existingItems.any { it.id == importedItem.id }) {
                                java.util.UUID.randomUUID().toString()
                            } else {
                                importedItem.id
                            }
                            existingItems.add(
                                importedItem.copy(
                                    id = safeItemId,
                                    homeId = targetHomeId,
                                    nfcTagUid = importedUid
                                )
                            )
                            addedItemsCount++
                        }
                    }

                    prefs[Keys.HOMES_JSON] = json.encodeToString(existingHomes)
                    prefs[Keys.ITEMS_JSON] = json.encodeToString(existingItems)
                    prefs[Keys.INITIALIZED] = true
                    if (applySettingsOnMerge) {
                        applyPortableSettings(prefs, backup.settings)
                    }

                    outcome = BackupImportOutcome(
                        mode = mode,
                        totalHomes = existingHomes.size,
                        totalItems = existingItems.size,
                        addedHomes = addedHomesCount,
                        addedItems = addedItemsCount
                    )
                }
            }
        }

        LeavingCheckWidgetProvider.requestUpdate(context)
        return outcome
    }

    private fun applyPortableSettings(
        prefs: MutablePreferences,
        snapshot: BackupSettingsSnapshot
    ) {
        prefs[Keys.HOME_WIFI_RESET_ENABLED] = snapshot.homeWifiResetEnabled
        prefs[Keys.MIN_AWAY_MINUTES_FOR_RESET] = snapshot.minAwayMinutesForReset.coerceAtLeast(0)
        prefs[Keys.DAILY_TIME_RESET_ENABLED] = snapshot.dailyTimeResetEnabled
        if (isValidTimeFormat(snapshot.dailyResetTime)) {
            prefs[Keys.DAILY_RESET_TIME] = snapshot.dailyResetTime
        }
        prefs[Keys.THEME_MODE] = BackupCodec.parseThemeMode(snapshot.themeMode).name
        prefs[Keys.LANGUAGE_CODE] = snapshot.languageCode.trim().lowercase(Locale.ROOT)
            .ifBlank { LANGUAGE_SYSTEM }
        prefs[Keys.AUTO_UPDATE_CHECK_ENABLED] = snapshot.autoUpdateCheckEnabled
    }

    private fun deduplicateNfcUids(items: List<CheckItem>): List<CheckItem> {
        val seenUids = mutableSetOf<String>()
        return items.map { item ->
            val uid = item.nfcTagUid?.trim()?.uppercase(Locale.ROOT)?.takeIf { it.isNotEmpty() }
            if (uid != null && !seenUids.add(uid)) {
                item.copy(
                    nfcTagUid = null,
                    needsTagRewrite = false,
                    tagWifiOmittedForSpace = false,
                    tagDetails = null
                )
            } else {
                item.copy(nfcTagUid = uid)
            }
        }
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
                shareKey = generateHomeShareKey(),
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

    private fun disambiguateHomeName(
        baseName: String,
        wifiSsid: String?,
        existingHomes: List<HomeProfile>
    ): String {
        val cleanBase = baseName.trim().ifBlank { "Zuhause" }
        if (existingHomes.none { it.name.equals(cleanBase, ignoreCase = true) }) {
            return cleanBase
        }
        val cleanWifi = sanitizeSsid(wifiSsid)
        if (cleanWifi != null) {
            val wifiCandidate = "$cleanBase ($cleanWifi)"
            if (existingHomes.none { it.name.equals(wifiCandidate, ignoreCase = true) }) {
                return wifiCandidate
            }
        }
        for (index in 2..99) {
            val numbered = "$cleanBase ($index)"
            if (existingHomes.none { it.name.equals(numbered, ignoreCase = true) }) {
                return numbered
            }
        }
        return "$cleanBase (${generateHomeShareKey().take(4)})"
    }

    private fun defaultStarterItemsForHome(homeId: String, strings: AppStrings): List<CheckItem> = listOf(
        CheckItem(homeId = homeId, title = strings["defaults.starter_1"]),
        CheckItem(homeId = homeId, title = strings["defaults.starter_2"]),
        CheckItem(homeId = homeId, title = strings["defaults.starter_3"]),
        CheckItem(homeId = homeId, title = strings["defaults.starter_4"])
    )
}
