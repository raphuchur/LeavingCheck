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
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import com.leavingcheck.app.i18n.LocalAppStrings
import com.leavingcheck.app.nfc.HapticFeedbackHelper
import com.leavingcheck.app.nfc.NfcTagInspector
import com.leavingcheck.app.nfc.NfcTagParser
import com.leavingcheck.app.ui.screens.MainScreen
import com.leavingcheck.app.ui.theme.LeavingCheckTheme
import com.leavingcheck.app.viewmodel.LeavingCheckViewModel
import com.leavingcheck.app.wifi.HomeWifiMonitor
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private val viewModel: LeavingCheckViewModel by viewModels {
        val app = application as LeavingCheckApplication
        LeavingCheckViewModel.Factory(
            app.repository,
            app.updateManager,
            app.localizationManager,
            app.backupFileManager
        )
    }

    private var nfcAdapter: NfcAdapter? = null
    private lateinit var homeWifiMonitor: HomeWifiMonitor

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val app = application as LeavingCheckApplication
        nfcAdapter = NfcAdapter.getDefaultAdapter(this)
        homeWifiMonitor = HomeWifiMonitor(
            context = this,
            repository = app.repository,
            onWifiEvaluation = { outcome ->
                runOnUiThread { viewModel.onWifiEvaluation(outcome) }
            }
        )

        if (savedInstanceState == null) {
            processNfcIntent(intent)
        }

        setContent {
            val uiState by viewModel.uiState.collectAsStateWithLifecycle()
            val appStrings = remember(uiState.settings.languageCode) {
                app.localizationManager.getStrings(uiState.settings.languageCode)
            }
            LeavingCheckTheme(themeMode = uiState.settings.themeMode) {
                CompositionLocalProvider(LocalAppStrings provides appStrings) {
                    MainScreen(viewModel = viewModel)
                }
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

        if (state.isNfcInspectModeActive && detectedTag != null) {
            viewModel.onNfcTagDetectedForInspect(
                tag = detectedTag,
                cachedMessageHint = parsed.rawNdefMessage
            ) {
                HapticFeedbackHelper.vibrateNfcConfirmation(this)
            }
            return
        }

        if (detectedTag != null) {
            lifecycleScope.launch {
                val resolvedPayload = parsed.payload ?: NfcTagParser.readPayloadFromTag(detectedTag)
                val inspectedDetails = runCatching {
                    NfcTagInspector.inspectTag(detectedTag, parsed.rawNdefMessage)
                }.getOrNull()
                viewModel.onNfcTagScanned(
                    tagUidHex = parsed.uidHex,
                    payload = resolvedPayload,
                    tagDetails = inspectedDetails
                ) {
                    HapticFeedbackHelper.vibrateNfcConfirmation(this@MainActivity)
                }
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
