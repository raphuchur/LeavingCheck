package com.leavingcheck.app.data

import kotlinx.serialization.Serializable
import java.util.UUID

const val DEFAULT_HOME_ID = "default-home"
const val LEGACY_SHARED_DEFAULT_KEY = "home0001"

fun generateHomeShareKey(): String {
    var candidate: String
    do {
        candidate = UUID.randomUUID().toString().replace("-", "").take(8).lowercase()
    } while (candidate.equals(LEGACY_SHARED_DEFAULT_KEY, ignoreCase = true))
    return candidate
}

fun isLegacySharedHomeKey(key: String?): Boolean =
    key.isNullOrBlank() || key.equals(LEGACY_SHARED_DEFAULT_KEY, ignoreCase = true)

@Serializable
data class HomeProfile(
    val id: String = UUID.randomUUID().toString(),
    val shareKey: String = generateHomeShareKey(),
    val name: String,
    val previousNames: List<String> = emptyList(),
    val wifiSsids: List<String> = emptyList(),
    val wasAwayFromWifi: Boolean = false,
    val leftWifiTimestamp: Long? = null,
    val lastAutoResetTimestamp: Long? = null
) {
    val primaryWifiSsid: String?
        get() = wifiSsids.firstOrNull()?.trim()?.takeIf { it.isNotEmpty() }

    fun matchesWifiSsid(ssid: String?): Boolean {
        val clean = ssid?.trim()?.removeSurrounding("\"")?.takeIf { it.isNotEmpty() } ?: return false
        return wifiSsids.any { it.trim().equals(clean, ignoreCase = true) }
    }
}
