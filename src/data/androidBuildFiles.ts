import { AndroidProjectFile } from '../types/leavingCheck';

import buildApkYml from '../../.github/workflows/build-apk.yml?raw';
import libsVersionsToml from '../../gradle/libs.versions.toml?raw';
import settingsGradleKts from '../../settings.gradle.kts?raw';
import rootBuildGradleKts from '../../build.gradle.kts?raw';
import appBuildGradleKts from '../../app/build.gradle.kts?raw';
import proguardRulesPro from '../../app/proguard-rules.pro?raw';
import gradleProperties from '../../gradle.properties?raw';
import gradleWrapperProperties from '../../gradle/wrapper/gradle-wrapper.properties?raw';
import androidManifestXml from '../../app/src/main/AndroidManifest.xml?raw';
import filePathsXml from '../../app/src/main/res/xml/file_paths.xml?raw';
import nfcTechFilterXml from '../../app/src/main/res/xml/nfc_tech_filter.xml?raw';
import widgetInfoXml from '../../app/src/main/res/xml/leaving_check_widget_info.xml?raw';
import widgetLayoutXml from '../../app/src/main/res/layout/widget_leaving_check.xml?raw';
import widgetBgReadyXml from '../../app/src/main/res/drawable/widget_bg_ready.xml?raw';
import widgetBgPendingXml from '../../app/src/main/res/drawable/widget_bg_pending.xml?raw';
import widgetBgEmptyXml from '../../app/src/main/res/drawable/widget_bg_empty.xml?raw';
import icWidgetReadyXml from '../../app/src/main/res/drawable/ic_widget_ready.xml?raw';
import icWidgetPendingXml from '../../app/src/main/res/drawable/ic_widget_pending.xml?raw';
import stringsXml from '../../app/src/main/res/values/strings.xml?raw';
import stringsDeXml from '../../app/src/main/res/values-de/strings.xml?raw';
import colorsXml from '../../app/src/main/res/values/colors.xml?raw';
import themesXml from '../../app/src/main/res/values/themes.xml?raw';
import icLauncherForegroundXml from '../../app/src/main/res/drawable/ic_launcher_foreground.xml?raw';
import icLauncherXml from '../../app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml?raw';
import icLauncherRoundXml from '../../app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml?raw';
import localeEnJson from '../../locales/en.json?raw';
import localeDeJson from '../../locales/de.json?raw';
import readmeMd from '../../README.md?raw';
import changelogMd from '../../CHANGELOG.md?raw';
import privacyMd from '../../PRIVACY.md?raw';
import licenseText from '../../LICENSE?raw';

export const ANDROID_BUILD_FILES: AndroidProjectFile[] = [
  {
    path: '.github/workflows/build-apk.yml',
    category: 'APK-CI-Pipeline',
    language: 'yaml',
    summary: 'Signierter Release-APK-Build (assembleRelease), Fail-Fast-Secret-Prüfung & privates GitHub Release',
    content: buildApkYml,
  },
  {
    path: 'gradle/libs.versions.toml',
    category: 'Gradle & Build',
    language: 'toml',
    summary: 'Zentraler Gradle Version Catalog für AGP, Kotlin 2.0, Compose BOM, DataStore & WorkManager',
    content: libsVersionsToml,
  },
  {
    path: 'settings.gradle.kts',
    category: 'Gradle & Build',
    language: 'kotlin',
    summary: 'Projekt-Settings und Plugin-Repositories',
    content: settingsGradleKts,
  },
  {
    path: 'build.gradle.kts',
    category: 'Gradle & Build',
    language: 'kotlin',
    summary: 'Top-Level-Gradle-Konfiguration mit Kotlin-, Compose- und Serialization-Plugins',
    content: rootBuildGradleKts,
  },
  {
    path: 'app/build.gradle.kts',
    category: 'Gradle & Build',
    language: 'kotlin',
    summary: 'Automatische Versionierung, persistente Release-Signierung (CI-Secrets/keystore.properties) & leavingCheck_<Version>.apk',
    content: appBuildGradleKts,
  },
  {
    path: 'app/proguard-rules.pro',
    category: 'Gradle & Build',
    language: 'properties',
    summary: 'ProGuard/R8-Regeln für Release-Builds (Kotlinx Serialization & Homescreen-Widget)',
    content: proguardRulesPro,
  },
  {
    path: 'gradle.properties',
    category: 'Gradle & Build',
    language: 'properties',
    summary: 'Standard-JVM-Speicher, AndroidX und Kotlin-Code-Style-Einstellungen',
    content: gradleProperties,
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    category: 'Gradle & Build',
    language: 'properties',
    summary: 'Gradle-Version 8.10.2 für Android Studio Sync',
    content: gradleWrapperProperties,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'NFC-, WLAN-, Standort-, Internet- & Update-Install-Berechtigungen, FileProvider und Widget-Receiver',
    content: androidManifestXml,
  },
  {
    path: 'app/src/main/res/xml/file_paths.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Abgeschottete FileProvider-Pfadfreigabe ausschließlich für cache/updates/ (APK-Installer)',
    content: filePathsXml,
  },
  {
    path: 'app/src/main/res/xml/nfc_tech_filter.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Unterstützte NFC-Tag-Technologien (NfcA, Ndef, MifareUltralight, NfcB, NfcF, NfcV, IsoDep)',
    content: nfcTechFilterXml,
  },
  {
    path: 'app/src/main/res/xml/leaving_check_widget_info.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Widget-Metadaten für anpassbare Größe (2×1 kompakt bis 4×2 mittel)',
    content: widgetInfoXml,
  },
  {
    path: 'app/src/main/res/layout/widget_leaving_check.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Adaptives RemoteViews-Layout für 2×1 (Status + Uhrzeit) und 4×2 (inkl. offene Punkte)',
    content: widgetLayoutXml,
  },
  {
    path: 'app/src/main/res/drawable/widget_bg_ready.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Grüner Widget-Hintergrund (Alles geprüft)',
    content: widgetBgReadyXml,
  },
  {
    path: 'app/src/main/res/drawable/widget_bg_pending.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Warmer Amber-Widget-Hintergrund (Noch Punkte offen)',
    content: widgetBgPendingXml,
  },
  {
    path: 'app/src/main/res/drawable/widget_bg_empty.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Neutraler Widget-Hintergrund (Leere Checkliste)',
    content: widgetBgEmptyXml,
  },
  {
    path: 'app/src/main/res/drawable/ic_widget_ready.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Vektor-Icon für vollständig geprüften Status im Homescreen-Widget',
    content: icWidgetReadyXml,
  },
  {
    path: 'app/src/main/res/drawable/ic_widget_pending.xml',
    category: 'Homescreen-Widget',
    language: 'xml',
    summary: 'Vektor-Icon für offene Prüfpunkte im Homescreen-Widget',
    content: icWidgetPendingXml,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'App-Name und englische Standard-Widget-Beschreibung (Fallback)',
    content: stringsXml,
  },
  {
    path: 'app/src/main/res/values-de/strings.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Deutsche Widget-Beschreibung für den Android-Widget-Picker',
    content: stringsDeXml,
  },
  {
    path: 'locales/en.json',
    category: 'Manifest & Ressourcen',
    language: 'json',
    summary: 'Englische Sprachdatei (Standard-Fallback & Basis für Community-Übersetzungen)',
    content: localeEnJson,
  },
  {
    path: 'locales/de.json',
    category: 'Manifest & Ressourcen',
    language: 'json',
    summary: 'Deutsche Sprachdatei (einzelne JSON-Datei im gemeinsamen Ordner locales/)',
    content: localeDeJson,
  },
  {
    path: 'app/src/main/res/values/colors.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Adaptive Launcher-Icon-Hintergrundfarbe',
    content: colorsXml,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Material-Basis-Theme ohne ActionBar für Edge-to-Edge Jetpack Compose',
    content: themesXml,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Vektor-App-Icon',
    content: icLauncherForegroundXml,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Adaptives Launcher-Icon für Android 8+',
    content: icLauncherXml,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    category: 'Manifest & Ressourcen',
    language: 'xml',
    summary: 'Rundes adaptives Launcher-Icon',
    content: icLauncherRoundXml,
  },
  {
    path: 'README.md',
    category: 'APK-CI-Pipeline',
    language: 'markdown',
    summary: 'Ausführliche GitHub-Dokumentation für raphuchur/LeavingCheck inkl. Privatprojekt-Hinweis, Haftung & Datenschutz',
    content: readmeMd,
  },
  {
    path: 'CHANGELOG.md',
    category: 'APK-CI-Pipeline',
    language: 'markdown',
    summary: 'Vollständige Versionshistorie aller Releases (automatische Quelle für GitHub-Release-Notes & In-App-Update-Changelog)',
    content: changelogMd,
  },
  {
    path: 'PRIVACY.md',
    category: 'APK-CI-Pipeline',
    language: 'markdown',
    summary: 'Kompakter Datenschutzhinweis (100 % Offline-Betrieb, lokale WLAN-SSID-Nutzung, reines Privatprojekt)',
    content: privacyMd,
  },
  {
    path: 'LICENSE',
    category: 'APK-CI-Pipeline',
    language: 'markdown',
    summary: 'MIT-Open-Source-Lizenz inkl. standardisiertem Gewährleistungs- und Haftungsausschluss',
    content: licenseText,
  },
];
