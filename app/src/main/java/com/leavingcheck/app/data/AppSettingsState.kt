package com.leavingcheck.app.data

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
