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
    val activeHomeId: String = DEFAULT_HOME_ID,
    val homeWifiResetEnabled: Boolean = true,
    val minAwayMinutesForReset: Int = 10,
    val dailyTimeResetEnabled: Boolean = false,
    val dailyResetTime: String = "04:00",
    val lastDailyResetDate: String? = null,
    val lastAutoResetTimestamp: Long? = null,
    val themeMode: AppThemeMode = AppThemeMode.SYSTEM,
    val hasCompletedOnboarding: Boolean = false,
    val autoUpdateCheckEnabled: Boolean = true,
    val lastUpdateCheckTimestamp: Long? = null,
    val dismissedUpdateVersion: String? = null
)
