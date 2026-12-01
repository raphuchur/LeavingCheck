package com.leavingcheck.app

import android.app.PendingIntent
import android.content.Intent
import android.nfc.NfcAdapter
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.leavingcheck.app.nfc.HapticFeedbackHelper
import com.leavingcheck.app.nfc.NfcTagParser
import com.leavingcheck.app.ui.screens.MainScreen
import com.leavingcheck.app.ui.theme.LeavingCheckTheme
import com.leavingcheck.app.viewmodel.LeavingCheckViewModel
import com.leavingcheck.app.wifi.HomeWifiMonitor

class MainActivity : ComponentActivity() {

    private val viewModel: LeavingCheckViewModel by viewModels {
        val app = application as LeavingCheckApplication
        LeavingCheckViewModel.Factory(app.repository, app.updateManager)
    }

    private var nfcAdapter: NfcAdapter? = null
    private lateinit var homeWifiMonitor: HomeWifiMonitor

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        nfcAdapter = NfcAdapter.getDefaultAdapter(this)
        homeWifiMonitor = HomeWifiMonitor(
            context = this,
            repository = (application as LeavingCheckApplication).repository,
            onWifiEvaluation = { outcome ->
                runOnUiThread { viewModel.onWifiEvaluation(outcome) }
            }
        )

        if (savedInstanceState == null) {
            processNfcIntent(intent)
        }

        setContent {
            val uiState by viewModel.uiState.collectAsStateWithLifecycle()
            LeavingCheckTheme(themeMode = uiState.settings.themeMode) {
                MainScreen(viewModel = viewModel)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        enableNfcForegroundDispatch()
        homeWifiMonitor.start()
        viewModel.onAppResumed()
    }

    override fun onPause() {
        disableNfcForegroundDispatch()
        homeWifiMonitor.stop()
        super.onPause()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        processNfcIntent(intent)
    }

    private fun processNfcIntent(intent: Intent?) {
        val parsed = NfcTagParser.parseIntent(intent) ?: return
        val state = viewModel.uiState.value
        val detectedTag = parsed.tag

        if (state.isNfcWriteModeActive && detectedTag != null) {
            viewModel.onNfcTagDetectedForWrite(
                tag = detectedTag,
                packageName = packageName
            ) {
                HapticFeedbackHelper.vibrateNfcConfirmation(this)
            }
            return
        }

        viewModel.onNfcTagScanned(
            tagUidHex = parsed.uidHex,
            payload = parsed.payload
        ) {
            HapticFeedbackHelper.vibrateNfcConfirmation(this)
        }
    }

    private fun enableNfcForegroundDispatch() {
        val adapter = nfcAdapter ?: return
        if (!adapter.isEnabled) return

        val nfcIntent = Intent(this, javaClass).apply {
            addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }

        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }

        val pendingIntent = PendingIntent.getActivity(this, 0, nfcIntent, flags)
        adapter.enableForegroundDispatch(this, pendingIntent, null, null)
    }

    private fun disableNfcForegroundDispatch() {
        runCatching {
            nfcAdapter?.disableForegroundDispatch(this)
        }
    }
}
