import { AndroidProjectFile } from '../types/leavingCheck';

import leavingCheckViewModelKt from '../../app/src/main/java/com/leavingcheck/app/viewmodel/LeavingCheckViewModel.kt?raw';
import themeKt from '../../app/src/main/java/com/leavingcheck/app/ui/theme/Theme.kt?raw';
import homeSelectorBarKt from '../../app/src/main/java/com/leavingcheck/app/ui/components/HomeSelectorBar.kt?raw';
import statusSummaryCardKt from '../../app/src/main/java/com/leavingcheck/app/ui/components/StatusSummaryCard.kt?raw';
import checkItemRowKt from '../../app/src/main/java/com/leavingcheck/app/ui/components/CheckItemRow.kt?raw';
import checkDialogsKt from '../../app/src/main/java/com/leavingcheck/app/ui/components/CheckDialogs.kt?raw';
import onboardingTutorialDialogKt from '../../app/src/main/java/com/leavingcheck/app/ui/components/OnboardingTutorialDialog.kt?raw';
import permissionOnboardingDialogKt from '../../app/src/main/java/com/leavingcheck/app/ui/components/PermissionOnboardingDialog.kt?raw';
import updateBannerCardKt from '../../app/src/main/java/com/leavingcheck/app/ui/components/UpdateBannerCard.kt?raw';
import settingsBottomSheetKt from '../../app/src/main/java/com/leavingcheck/app/ui/components/SettingsBottomSheet.kt?raw';
import mainScreenKt from '../../app/src/main/java/com/leavingcheck/app/ui/screens/MainScreen.kt?raw';
import nfcTagWriterScreenKt from '../../app/src/main/java/com/leavingcheck/app/ui/screens/NfcTagWriterScreen.kt?raw';
import leavingCheckApplicationKt from '../../app/src/main/java/com/leavingcheck/app/LeavingCheckApplication.kt?raw';
import mainActivityKt from '../../app/src/main/java/com/leavingcheck/app/MainActivity.kt?raw';

export const ANDROID_UI_KOTLIN_FILES: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/leavingcheck/app/viewmodel/LeavingCheckViewModel.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Reaktives StateFlow-ViewModel für mehrere Zuhause, NFC-v2, Pro-Zuhause-WLAN-Reset, Uhrzeit-Reset & Dark Mode',
    content: leavingCheckViewModelKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/theme/Theme.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Material 3 Light- und Dark-ColorSchemes mit System-/Hell-/Dunkel-Umschaltung',
    content: themeKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/HomeSelectorBar.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Horizontale Zuhause-Auswahlleiste für schnellen manuellen Wechsel zwischen Wohnungen',
    content: homeSelectorBarKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/StatusSummaryCard.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Prominente Status-Karte mit Zuhause-Kontext (Grün: Alles geprüft / Amber: Noch X von Y offen)',
    content: statusSummaryCardKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/CheckItemRow.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Checklisten-Zeile mit Tap-Toggle, formatiertem Zeitstempel, NFC-Icon und Kontextmenü',
    content: checkItemRowKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/CheckDialogs.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Dialoge zum Hinzufügen/Umbenennen sowie fokussierter Auto-Create-Dialog für neue NFC-Sticker',
    content: checkDialogsKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/OnboardingTutorialDialog.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Kompaktes 5-Schritte-Erststart-Tutorial als Material-3-Karten-Modal (jederzeit überspringbar & neu startbar)',
    content: onboardingTutorialDialogKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/PermissionOnboardingDialog.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Übersichtskarte zur Berechtigungs-Erklärung und -Abfrage beim Erststart (Standort, Hintergrund, App-Updates) plus einmalige Nachfrage beim Neustart',
    content: permissionOnboardingDialogKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/UpdateBannerCard.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Dezentes, wegklickbares Update-Banner für neue GitHub-Releases mit Download-Fortschritt und Direkt-Install',
    content: updateBannerCardKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/components/SettingsBottomSheet.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Einstellungs-Menü mit Mehr-Zuhause- & WLAN-Verwaltung, Karenzzeit, Uhrzeit-Reset, Dark Mode, Tutorial-Neustart & GitHub-Link',
    content: settingsBottomSheetKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/screens/MainScreen.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Material-3-Hauptbildschirm mit Zuhause-Umschalter, 2-Tab-Navigation (Checkliste & NFC-Tags) und FAB',
    content: mainScreenKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/ui/screens/NfcTagWriterScreen.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Eigene Seite zum Beschreiben von Offline-v2-NFC-Tags (Punkt + Zuhause + AAR) für gemeinsames Nutzen',
    content: nfcTagWriterScreenKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/LeavingCheckApplication.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'Application-Klasse mit Singleton-Repository und WorkManager-Planung beim App-Start',
    content: leavingCheckApplicationKt,
  },
  {
    path: 'app/src/main/java/com/leavingcheck/app/MainActivity.kt',
    category: 'ViewModel & UI',
    language: 'kotlin',
    summary: 'MainActivity mit Theme-Observer, NFC ForegroundDispatch, onCreate/onNewIntent und HomeWifiMonitor',
    content: mainActivityKt,
  },
];
