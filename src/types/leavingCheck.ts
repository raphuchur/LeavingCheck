export type AppThemeMode = 'system' | 'light' | 'dark';

export interface HomeProfile {
  id: string;
  shareKey: string;
  name: string;
  previousNames?: string[];
  wifiSsids: string[];
  wasAwayFromWifi: boolean;
  leftWifiTimestamp: number | null;
  lastAutoResetTimestamp: number | null;
}

export interface CheckItem {
  id: string;
  homeId: string;
  title: string;
  previousTitles?: string[];
  nfcTagUid: string | null;
  nfcTagProgrammed?: boolean;
  tagVersion?: number;
  needsTagRewrite?: boolean;
  writtenHomeName?: string | null;
  writtenItemTitle?: string | null;
  writtenWifiSsid?: string | null;
  tagWifiOmittedForSpace?: boolean;
  isChecked: boolean;
  lastCheckedTimestamp: number | null;
}

export interface PendingTagRewrite {
  itemId: string;
  itemTitle: string;
  homeId: string;
  homeName: string;
  tagUidHex: string;
  outdatedTagHomeName: string | null;
  outdatedTagItemTitle: string | null;
  outdatedTagFormat?: boolean;
  outdatedTagWifiSsid?: string | null;
  wifiUpdateNeeded?: boolean;
  targetWifiSsid?: string | null;
}

export interface SharedNfcTagPayload {
  version?: number;
  itemIdPrefix?: string;
  homeShareKey: string;
  homeName: string;
  itemTitle: string;
  wifiSsid?: string | null;
}

export type NfcWriteState =
  | { status: 'idle' }
  | { status: 'ready'; itemId: string; itemTitle: string; homeName: string }
  | {
      status: 'success';
      itemTitle: string;
      homeName: string;
      tagUidHex: string;
      byteCount: number;
      wifiSsidIncluded?: string | null;
      wifiOmittedDueToSpace?: boolean;
    };

export interface ReleaseUpdateInfo {
  versionName: string;
  tagName: string;
  releaseName: string;
  releaseNotes: string;
  apkFileName: string;
  apkSizeBytes: number;
  htmlUrl: string;
}

export type AppUpdateState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'upToDate'; currentVersion: string }
  | { status: 'available'; release: ReleaseUpdateInfo }
  | {
      status: 'downloading';
      release: ReleaseUpdateInfo;
      downloadedBytes: number;
      totalBytes: number;
      progressPercent: number;
    }
  | { status: 'readyToInstall'; release: ReleaseUpdateInfo }
  | { status: 'error'; message: string };

export interface AppSettingsState {
  activeHomeId: string;
  homeWifiResetEnabled: boolean;
  minAwayMinutesForReset: number;
  dailyTimeResetEnabled: boolean;
  dailyResetTime: string; // "HH:mm", e.g. "04:00"
  lastDailyResetDate: string | null; // "YYYY-MM-DD"
  lastAutoResetTimestamp: number | null;
  themeMode: AppThemeMode;
  languageCode: string; // 'system' | locale code from locales/*.json
  autoUpdateCheckEnabled: boolean;
  lastUpdateCheckTimestamp: number | null;
  dismissedUpdateVersion: string | null;
}

export interface WifiPermissionState {
  fineLocationGranted: boolean;
  backgroundLocationGranted: boolean;
  nearbyWifiGranted: boolean;
}

export type ActiveWorkspaceTab = 'preview' | 'code' | 'apk';

export type AndroidFileCategory =
  | 'Gradle & Build'
  | 'Manifest & Ressourcen'
  | 'Daten & Persistenz'
  | 'NFC & WLAN'
  | 'Homescreen-Widget'
  | 'ViewModel & UI'
  | 'APK-CI-Pipeline';

export interface AndroidProjectFile {
  path: string;
  category: AndroidFileCategory;
  language: 'kotlin' | 'toml' | 'xml' | 'yaml' | 'properties' | 'markdown' | 'json';
  summary: string;
  content: string;
}

export type BackupImportMode = 'replace' | 'merge';

export interface BackupSettingsSnapshot {
  activeHomeId: string;
  homeWifiResetEnabled: boolean;
  minAwayMinutesForReset: number;
  dailyTimeResetEnabled: boolean;
  dailyResetTime: string;
  themeMode: AppThemeMode;
  languageCode: string;
  autoUpdateCheckEnabled: boolean;
}

export interface BackupSummary {
  exportedAt: number;
  appVersion: string;
  homeCount: number;
  itemCount: number;
  nfcTagCount: number;
  wifiCount: number;
}

export interface PendingBackupImport {
  format: string;
  schemaVersion: number;
  exportedAt: number;
  appVersion: string;
  homes: HomeProfile[];
  items: CheckItem[];
  settings: BackupSettingsSnapshot;
  summary: BackupSummary;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: number;
  kind: 'nfc' | 'wifi' | 'check' | 'reset' | 'update';
  message: string;
}
