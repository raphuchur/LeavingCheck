export type AppThemeMode = 'system' | 'light' | 'dark';

export interface CheckItem {
  id: string;
  title: string;
  nfcTagUid: string | null;
  nfcTagProgrammed?: boolean;
  isChecked: boolean;
  lastCheckedTimestamp: number | null;
}

export type NfcWriteState =
  | { status: 'idle' }
  | { status: 'ready'; itemId: string; itemTitle: string }
  | { status: 'success'; itemTitle: string; tagUidHex: string };

export interface AppSettingsState {
  homeWifiSsid: string | null;
  homeWifiResetEnabled: boolean;
  minAwayMinutesForReset: number;
  wasAwayFromHomeWifi: boolean;
  leftHomeWifiTimestamp: number | null;
  dailyTimeResetEnabled: boolean;
  dailyResetTime: string; // "HH:mm", e.g. "04:00"
  lastDailyResetDate: string | null; // "YYYY-MM-DD"
  lastAutoResetTimestamp: number | null;
  themeMode: AppThemeMode;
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
  language: 'kotlin' | 'toml' | 'xml' | 'yaml' | 'properties' | 'markdown';
  summary: string;
  content: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: number;
  kind: 'nfc' | 'wifi' | 'check' | 'reset';
  message: string;
}
