package com.leavingcheck.app.data

import com.leavingcheck.app.i18n.LANGUAGE_SYSTEM
import kotlinx.serialization.Serializable

@Serializable
enum class AppThemeMode {
    SYSTEM,
    LIGHT,
    DARK
}

const val PERMISSION_PROMPT_STAGE_NOT_SHOWN = 0
const val PERMISSION_PROMPT_STAGE_INITIAL_SHOWN = 1
const val PERMISSION_PROMPT_STAGE_COMPLETED = 2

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
    val languageCode: String = LANGUAGE_SYSTEM,
    val hasCompletedOnboarding: Boolean = false,
    val permissionPromptStage: Int = PERMISSION_PROMPT_STAGE_NOT_SHOWN,
    val autoUpdateCheckEnabled: Boolean = true,
    val lastUpdateCheckTimestamp: Long? = null,
    val dismissedUpdateVersion: String? = null
)
