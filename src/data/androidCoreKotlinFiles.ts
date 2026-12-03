import { AndroidProjectFile } from '../types/leavingCheck';

import homeProfileKt from '../../app/src/main/java/com/leavingcheck/app/data/HomeProfile.kt?raw';
import checkItemKt from '../../app/src/main/java/com/leavingcheck/app/data/CheckItem.kt?raw';
import nfcTagDetailsKt from '../../app/src/main/java/com/leavingcheck/app/data/NfcTagDetails.kt?raw';
import appSettingsStateKt from '../../app/src/main/java/com/leavingcheck/app/data/AppSettingsState.kt?raw';
import leavingCheckBackupKt from '../../app/src/main/java/com/leavingcheck/app/data/LeavingCheckBackup.kt?raw';
import backupFileManagerKt from '../../app/src/main/java/com/leavingcheck/app/data/BackupFileManager.kt?raw';
import leavingCheckRepositoryKt from '../../app/src/main/java/com/leavingcheck/app/data/LeavingCheckRepository.kt?raw';
import leavingCheckWidgetProviderKt from '../../app/src/main/java/com/leavingcheck/app/widget/LeavingCheckWidgetProvider.kt?raw';
import nfcTagParserKt from '../../app/src/main/java/com/leavingcheck/app/nfc/NfcTagParser.kt?raw';
import nfcTagInspectorKt from '../../app/src/main/java/com/leavingcheck/app/nfc/NfcTagInspector.kt?raw';
import nfcTagWriterKt from '../../app/src/main/java/com/leavingcheck/app/nfc/NfcTagWriter.kt?raw';
import hapticFeedbackHelperKt from '../../app/src/main/java/com/leavingcheck/app/nfc/HapticFeedbackHelper.kt?raw';
import wifiSsidReaderKt from '../../app/src/main/java/com/leavingcheck/app/wifi/WifiSsidReader.kt?raw';
import homeWifiMonitorKt from '../../app/src/main/java/com/leavingcheck/app/wifi/HomeWifiMonitor.kt?raw';
import homeWifiCheckWorkerKt from '../../app/src/main/java/com/leavingcheck/app/wifi/HomeWifiCheckWorker.kt?raw';
import appUpdateManagerKt from '../../app/src/main/java/com/leavingcheck/app/update/AppUpdateManager.kt?raw';
import appLocalizationKt from '../../app/src/main/java/com/leavingcheck/app/i18n/AppLocalization.kt?raw';

export const ANDROID_CORE_KOTLIN_FILES: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/HomeProfile.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Zuhause-Profil mit eigener WLAN-Liste, NFC-ShareKey und getrenntem Abwesenheits-Status',
    content: homeProfileKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/CheckItem.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Serialisierbares Datenmodell für Checklisten-Einträge inkl. homeId, NFC-UID, Zeitstempel & gespeicherten Tag-Details',
    content: checkItemKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/NfcTagDetails.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Serialisierbares Modell für NFC-Hardware-, Speicher-, NDEF-Record- & Rohdaten-Metadaten',
    content: nfcTagDetailsKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/AppSettingsState.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Persistente Einstellungen für aktives Zuhause, WLAN-Karenzzeit, Uhrzeit-Reset & Dark Mode',
    content: appSettingsStateKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/LeavingCheckBackup.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Versioniertes JSON-Backup-Schema (v1), Codec & Validierung für Gerätewechsel (Ersetzen & Zusammenführen)',
    content: leavingCheckBackupKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/BackupFileManager.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'SAF-Export/Import (CreateDocument/OpenDocument) und FileProvider-Teilen-Menü inkl. 5-MB-Limit & Cache-Cleanup',
    content: backupFileManagerKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/data/LeavingCheckRepository.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'DataStore-Persistenz für mehrere Zuhause, Backup-Import/Export, getrennte WLAN-Karenzzeit-Resets, Offline-v3-NFC & Widget-Sync',
    content: leavingCheckRepositoryKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/i18n/AppLocalization.kt',
    category: 'Daten & Persistenz',
    language: 'kotlin',
    summary: 'Dynamischer Loader für locales/*.json mit automatischer Gerätesprachen-Erkennung, manuellem Wechsel & Englisch-Fallback',
    content: appLocalizationKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/widget/LeavingCheckWidgetProvider.kt',
    category: 'Homescreen-Widget',
    language: 'kotlin',
    summary: 'Responsives Android-Homescreen-Anzeigewidget (2×1 bis 4×2) mit aktivem Zuhause, Status & App-Start bei Klick',
    content: leavingCheckWidgetProviderKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/nfc/NfcTagParser.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Extrahiert Hardware-UID sowie LeavingCheck-NDEF-Payload v1–v3 (Punkt, Zuhause & WLAN) aus NFC-Intents',
    content: nfcTagParserKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/nfc/NfcTagInspector.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Liest Chip-Typ (inkl. NXP GET_VERSION), Hersteller, UID, HF-Parameter, Speicherauslastung, NDEF-Records & Rohdaten aus',
    content: nfcTagInspectorKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/nfc/NfcTagWriter.kt',
    category: 'NFC & WLAN',
    language: 'kotlin',
    summary: 'Beschreibt Ndef- & NdefFormatable-Tags im Offline-v3-Format + AAR und liest direkt danach alle Tag-Details aus',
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
  {
    path: 'app/src/main/java/com/leavingcheck/app/update/AppUpdateManager.kt',
    category: 'APK-CI-Pipeline',
    language: 'kotlin',
    summary: 'GitHub-Release-Check, SemVer-Vergleich, HTTPS-Allowlist, Streaming-APK-Download, FileProvider-Install & Auto-Cleanup',
    content: appUpdateManagerKt,
  },
];
