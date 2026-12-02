package com.leavingcheck.app.data

import kotlinx.serialization.Serializable
import java.util.UUID

const val DEFAULT_HOME_ID = "default-home"
const val DEFAULT_HOME_SHARE_KEY = "home0001"

fun generateHomeShareKey(): String =
    UUID.randomUUID().toString().replace("-", "").take(8).lowercase()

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
    fun matchesWifiSsid(ssid: String?): Boolean {
        val clean = ssid?.trim()?.removeSurrounding("\"")?.takeIf { it.isNotEmpty() } ?: return false
        return wifiSsids.any { it.trim().equals(clean, ignoreCase = true) }
    }
}
