package com.leavingcheck.app

import android.app.Application
import com.leavingcheck.app.data.BackupFileManager
import com.leavingcheck.app.data.LeavingCheckRepository
import com.leavingcheck.app.i18n.LocalizationManager
import com.leavingcheck.app.update.AppUpdateManager
import com.leavingcheck.app.wifi.HomeWifiWorkScheduler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class LeavingCheckApplication : Application() {

    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    lateinit var localizationManager: LocalizationManager
        private set

    lateinit var repository: LeavingCheckRepository
        private set

    lateinit var updateManager: AppUpdateManager
        private set

    lateinit var backupFileManager: BackupFileManager
        private set

    override fun onCreate() {
        super.onCreate()
        localizationManager = LocalizationManager(this)
        repository = LeavingCheckRepository(this, localizationManager)
        updateManager = AppUpdateManager(this)
        backupFileManager = BackupFileManager(this)
        HomeWifiWorkScheduler.schedule(this)

        appScope.launch {
            repository.ensureUniqueHomeShareKeys()
            updateManager.cleanupUnusedApks(BuildConfig.VERSION_NAME)
            backupFileManager.cleanupTempBackupFiles()
        }
    }
}
