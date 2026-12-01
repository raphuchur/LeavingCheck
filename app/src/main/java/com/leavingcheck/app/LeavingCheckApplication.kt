package com.leavingcheck.app

import android.app.Application
import com.leavingcheck.app.data.LeavingCheckRepository
import com.leavingcheck.app.wifi.HomeWifiWorkScheduler

class LeavingCheckApplication : Application() {

    lateinit var repository: LeavingCheckRepository
        private set

    override fun onCreate() {
        super.onCreate()
        repository = LeavingCheckRepository(this)
        HomeWifiWorkScheduler.schedule(this)
    }
}
