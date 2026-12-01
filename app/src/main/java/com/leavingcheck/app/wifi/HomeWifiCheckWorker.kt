package com.leavingcheck.app.wifi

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
