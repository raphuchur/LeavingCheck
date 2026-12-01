import { AndroidProjectFile } from '../types/leavingCheck';

import checkItemKt from '../../app/src/main/java/com/leavingcheck/app/data/CheckItem.kt?raw';
import appSettingsStateKt from '../../app/src/main/java/com/leavingcheck/app/data/AppSettingsState.kt?raw';
import leavingCheckRepositoryKt from '../../app/src/main/java/com/leavingcheck/app/data/LeavingCheckRepository.kt?raw';
import leavingCheckWidgetProviderKt from '../../app/src/main/java/com/leavingcheck/app/widget/LeavingCheckWidgetProvider.kt?raw';
import nfcTagParserKt from '../../app/src/main/java/com/leavingcheck/app/nfc/NfcTagParser.kt?raw';
import nfcTagWriterKt from '../../app/src/main/java/com/leavingcheck/app/nfc/NfcTagWriter.kt?raw';
import hapticFeedbackHelperKt from '../../app/src/main/java/com/leavingcheck/app/nfc/HapticFeedbackHelper.kt?raw';
import wifiSsidReaderKt from '../../app/src/main/java/com/leavingcheck/app/wifi/WifiSsidReader.kt?raw';
import homeWifiMonitorKt from '../../app/src/main/java/com/leavingcheck/app/wifi/HomeWifiMonitor.kt?raw';
import homeWifiCheckWorkerKt from '../../app/src/main/java/com/leavingcheck/app/wifi/HomeWifiCheckWorker.kt?raw';

export const ANDROID_CORE_KOTLIN_FILES: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/CheckItem.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Serialisierbares Datenmodell für Checklisten-Einträge inkl. NFC-UID und Zeitstempel',
    content: checkItemKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/AppSettingsState.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Persistente Einstellungen für Heim-WLAN-Rückkehr mit 10-Min-Karenzzeit, Uhrzeit-Reset & Dark Mode',
    content: appSettingsStateKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/LeavingCheckRepository.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'DataStore-Persistenz mit Heim-WLAN-Rückkehr-Karenzzeit, Uhrzeit-Reset und automatischer Widget-Aktualisierung',
    content: leavingCheckRepositoryKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/widget/LeavingCheckWidgetProvider.kt',
    category: 'Homescreen-Widget',
    language: 'kotlin',
    summary: 'Responsives Android-Homescreen-Anzeigewidget (2×1 bis 4×2) mit Status, letztem Prüfzeitpunkt & App-Start bei Klick',
    content: leavingCheckWidgetProviderKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/nfc/NfcTagParser.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Extrahiert Hardware-UID sowie LeavingCheck-NDEF-Payload-ID aus NFC-Intents (Android 8–15)',
    content: nfcTagParserKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/nfc/NfcTagWriter.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Beschreibt Ndef- & NdefFormatable-Tags mit Custom-MIME + Android Application Record (AAR) für Direktstart',
    content: nfcTagWriterKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/nfc/HapticFeedbackHelper.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Kurzes haptisches Vibrations-Feedback bei erfolgreicher NFC-Bestätigung',
    content: hapticFeedbackHelperKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/wifi/WifiSsidReader.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Liest die aktuelle WLAN-SSID über ConnectivityManager (API 29+) und WifiManager-Fallback',
    content: wifiSsidReaderKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/wifi/HomeWifiMonitor.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'ConnectivityManager.NetworkCallback (mit FLAG_INCLUDE_LOCATION_INFO ab Android 12) für Live-Reset',
    content: homeWifiMonitorKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/wifi/HomeWifiCheckWorker.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Periodischer WorkManager-Hintergrundcheck alle 15 Minuten für Heim-WLAN-Rückkehr & Uhrzeit-Reset',
    content: homeWifiCheckWorkerKt,
  },
];
