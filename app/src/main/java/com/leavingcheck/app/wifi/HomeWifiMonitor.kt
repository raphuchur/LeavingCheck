package com.leavingcheck.app.wifi

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiInfo
import android.os.Build
import com.leavingcheck.app.data.LeavingCheckRepository
import com.leavingcheck.app.data.WifiEvaluationOutcome
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class HomeWifiMonitor(
    private val context: Context,
    private val repository: LeavingCheckRepository,
    private val onWifiEvaluation: (WifiEvaluationOutcome) -> Unit = {}
) {
    private val connectivityManager =
        context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var isRegistered = false

    private val networkCallback: ConnectivityManager.NetworkCallback =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            object : ConnectivityManager.NetworkCallback(FLAG_INCLUDE_LOCATION_INFO) {
                override fun onCapabilitiesChanged(
                    network: Network,
                    networkCapabilities: NetworkCapabilities
                ) {
                    val info = networkCapabilities.transportInfo as? WifiInfo
                    val ssid = WifiSsidReader.cleanSsid(info?.ssid)
                        ?: WifiSsidReader.readCurrentSsid(context)
                    evaluateSsid(ssid)
                }

                override fun onLost(network: Network) {
                    evaluateSsid(null)
                }
            }
        } else {
            object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    evaluateSsid(WifiSsidReader.readCurrentSsid(context))
                }

                override fun onCapabilitiesChanged(
                    network: Network,
                    networkCapabilities: NetworkCapabilities
                ) {
                    evaluateSsid(WifiSsidReader.readCurrentSsid(context))
                }

                override fun onLost(network: Network) {
                    evaluateSsid(null)
                }
            }
        }

    fun start() {
        if (isRegistered) return
        val request = NetworkRequest.Builder()
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .build()

        runCatching {
            connectivityManager.registerNetworkCallback(request, networkCallback)
            isRegistered = true
        }

        evaluateSsid(WifiSsidReader.readCurrentSsid(context))
    }

    fun stop() {
        if (!isRegistered) return
        runCatching {
            connectivityManager.unregisterNetworkCallback(networkCallback)
        }
        isRegistered = false
    }

    private fun evaluateSsid(ssid: String?) {
        scope.launch {
            val outcome = repository.evaluateAutoResetRules(ssid)
            if (outcome.resetEvent != null || outcome.switchedHomeName != null) {
                onWifiEvaluation(outcome)
            }
        }
    }
}
