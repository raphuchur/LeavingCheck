import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityLogEntry,
  AppSettingsState,
  AppThemeMode,
  AppUpdateState,
  BackupImportMode,
  CheckItem,
  HomeProfile,
  NfcInspectState,
  NfcTagDetails,
  NfcWriteState,
  PendingBackupImport,
  PendingTagRewrite,
  PendingUnknownNfcTag,
  PermissionPromptMode,
  ReleaseChangelogLine,
  ReleaseUpdateInfo,
  SharedNfcTagPayload,
  WifiPermissionState,
} from '../types/leavingCheck';
import {
  buildLeavingCheckBackupJson,
  downloadBackupFile,
  getDefaultBackupFilename,
  parseAndValidateBackupJson,
  shareBackupFile,
} from '../utils/backup';
import { AppTranslator, createTranslator, LANGUAGE_SYSTEM } from '../utils/i18n';
import { buildSimulatedLeavingCheckTagDetails } from '../utils/nfcInspector';

const STORAGE_KEY_HOMES = 'leavingcheck_homes_v1';
const STORAGE_KEY_ITEMS = 'leavingcheck_items_v2';
const STORAGE_KEY_SETTINGS = 'leavingcheck_settings_v4';

const MY_HOME_ID = 'home-mine';
const PARTNER_HOME_ID = 'home-partner';
const LEGACY_SHARED_DEFAULT_KEY = 'home0001';

const DEFAULT_HOMES: HomeProfile[] = [
  {
    id: MY_HOME_ID,
    shareKey: 'mine84a1',
    name: 'Mein Zuhause',
    wifiSsids: ['FRITZ!Box-Zuhause'],
    wasAwayFromWifi: false,
    leftWifiTimestamp: null,
    lastAutoResetTimestamp: null,
  },
  {
    id: PARTNER_HOME_ID,
    shareKey: 'julia202',
    name: 'Bei Freundin',
    wifiSsids: ['Vodafone-Julia'],
    wasAwayFromWifi: true,
    leftWifiTimestamp: Date.now() - 1000 * 60 * 45,
    lastAutoResetTimestamp: null,
  },
];

const DEFAULT_STARTER_ITEMS: CheckItem[] = [
  {
    id: 'starter-herd',
    homeId: MY_HOME_ID,
    title: 'Herd aus',
    nfcTagUid: '04:A2:3F:19:8C:55:80',
    nfcTagProgrammed: true,
    tagVersion: 2,
    writtenHomeName: 'Mein Zuhause',
    writtenItemTitle: 'Herd aus',
    writtenWifiSsid: null,
    tagDetails: buildSimulatedLeavingCheckTagDetails({
      uidHex: '04:A2:3F:19:8C:55:80',
      chipModel: 'NTAG213',
      version: 2,
      itemIdPrefix: 'starte',
      homeShareKey: 'mine84a1',
      homeName: 'Mein Zuhause',
      itemTitle: 'Herd aus',
      wifiSsid: null,
      inspectedAtEpochMillis: Date.now() - 1000 * 60 * 145,
    }),
    isChecked: false,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 145,
  },
  {
    id: 'starter-fenster',
    homeId: MY_HOME_ID,
    title: 'Fenster geschlossen',
    nfcTagUid: '04:B9:71:02:4E:12:80',
    nfcTagProgrammed: true,
    tagVersion: 3,
    writtenHomeName: 'Mein Zuhause',
    writtenItemTitle: 'Fenster geschlossen',
    writtenWifiSsid: 'FRITZ!Box-Zuhause',
    tagDetails: buildSimulatedLeavingCheckTagDetails({
      uidHex: '04:B9:71:02:4E:12:80',
      chipModel: 'NTAG215',
      version: 3,
      itemIdPrefix: 'startf',
      homeShareKey: 'mine84a1',
      homeName: 'Mein Zuhause',
      itemTitle: 'Fenster geschlossen',
      wifiSsid: 'FRITZ!Box-Zuhause',
      inspectedAtEpochMillis: Date.now() - 1000 * 60 * 12,
    }),
    isChecked: true,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 12,
  },
  {
    id: 'starter-tuer',
    homeId: MY_HOME_ID,
    title: 'Wohnungstür abgeschlossen',
    nfcTagUid: '04:C4:11:88:3A:9F:80',
    tagDetails: null,
    isChecked: false,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 60 * 22,
  },
  {
    id: 'starter-schluessel',
    homeId: MY_HOME_ID,
    title: 'Schlüssel & Geldbörse',
    nfcTagUid: null,
    tagDetails: null,
    isChecked: false,
    lastCheckedTimestamp: null,
  },
  {
    id: 'partner-herd',
    homeId: PARTNER_HOME_ID,
    title: 'Herd & Kaffeemaschine aus',
    nfcTagUid: '04:D8:22:41:7A:10:80',
    nfcTagProgrammed: true,
    tagVersion: 3,
    writtenHomeName: 'Bei Freundin',
    writtenItemTitle: 'Herd & Kaffeemaschine aus',
    writtenWifiSsid: 'Vodafone-Julia',
    tagDetails: buildSimulatedLeavingCheckTagDetails({
      uidHex: '04:D8:22:41:7A:10:80',
      chipModel: 'NTAG216',
      version: 3,
      itemIdPrefix: 'partne',
      homeShareKey: 'julia202',
      homeName: 'Bei Freundin',
      itemTitle: 'Herd & Kaffeemaschine aus',
      wifiSsid: 'Vodafone-Julia',
      inspectedAtEpochMillis: Date.now() - 1000 * 60 * 90,
    }),
    isChecked: true,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 90,
  },
  {
    id: 'partner-balkon',
    homeId: PARTNER_HOME_ID,
    title: 'Balkontür zu',
    nfcTagUid: '04:E5:90:31:5B:44:80',
    nfcTagProgrammed: true,
    tagVersion: 3,
    writtenHomeName: 'Bei Freundin',
    writtenItemTitle: 'Balkontür zu',
    writtenWifiSsid: 'Vodafone-Julia',
    tagDetails: buildSimulatedLeavingCheckTagDetails({
      uidHex: '04:E5:90:31:5B:44:80',
      chipModel: 'NTAG213',
      version: 3,
      itemIdPrefix: 'partnb',
      homeShareKey: 'julia202',
      homeName: 'Bei Freundin',
      itemTitle: 'Balkontür zu',
      wifiSsid: 'Vodafone-Julia',
      inspectedAtEpochMillis: Date.now() - 1000 * 60 * 95,
    }),
    isChecked: false,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 95,
  },
  {
    id: 'partner-schluessel',
    homeId: PARTNER_HOME_ID,
    title: 'Schlüssel & Ladekabel',
    nfcTagUid: null,
    tagDetails: null,
    isChecked: false,
    lastCheckedTimestamp: null,
  },
];

const DEFAULT_SETTINGS: AppSettingsState = {
  activeHomeId: MY_HOME_ID,
  homeWifiResetEnabled: true,
  minAwayMinutesForReset: 10,
  dailyTimeResetEnabled: false,
  dailyResetTime: '04:00',
  lastDailyResetDate: null,
  lastAutoResetTimestamp: null,
  themeMode: 'system',
  languageCode: LANGUAGE_SYSTEM,
  permissionPromptStage: 2,
  autoUpdateCheckEnabled: true,
  lastUpdateCheckTimestamp: null,
  dismissedUpdateVersion: null,
};

const INITIAL_APP_VERSION = '1.3.0';

function cleanMarkdownInline(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, g1: string, g2: string) => g1 || g2)
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function parseReleaseChangelogLines(rawBody?: string | null): ReleaseChangelogLine[] {
  if (!rawBody || !rawBody.trim()) return [];
  const result: ReleaseChangelogLine[] = [];
  let inHtmlComment = false;

  for (const rawLine of rawBody.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('<!--')) {
      if (!trimmed.includes('-->')) inHtmlComment = true;
      continue;
    }
    if (inHtmlComment) {
      if (trimmed.includes('-->')) inHtmlComment = false;
      continue;
    }
    if (/^[-*_]{3,}$/.test(trimmed)) continue;
    if (trimmed.startsWith('# ') || trimmed.startsWith('## ')) continue;

    if (trimmed.startsWith('###')) {
      const heading = cleanMarkdownInline(trimmed.replace(/^#+/, '').trim());
      if (heading && heading.toLowerCase() !== 'full changelog') {
        result.push({ text: heading, isSectionHeader: true });
      }
      continue;
    }

    const withoutBullet = trimmed.replace(/^([-*•]|\d+\.)\s+/, '').trim();
    const cleaned = cleanMarkdownInline(withoutBullet);
    if (!cleaned || /^full changelog:/i.test(cleaned)) continue;

    result.push({ text: cleaned, isSectionHeader: false });
    if (result.length >= 30) break;
  }

  while (result.length > 0 && result[result.length - 1].isSectionHeader) {
    result.pop();
  }
  return result;
}

const SIMULATED_CHANGELOG_MARKDOWN = `### Neu
- **Intelligente Ersteinrichtung für neue NFC-Tags:** Unbekannte Tags erkennen automatisch per WLAN das aktuelle Zuhause und fragen, ob ein vorhandener Prüfpunkt ohne Tag ausgestattet oder ein neuer Prüfpunkt angelegt werden soll.
- **Direktes Anlegen bei vollständiger Ausstattung:** Haben bereits alle Prüfpunkte im Zuhause einen NFC-Tag, wird direkt ein neuer Prüfpunkt angelegt.
- **Sofortige UID-Verknüpfung & optionales Beschreiben:** Tags werden sofort per UID verknüpft (ohne den Haken zu verändern) und können im selben Schritt optional im v3-Format + Heim-WLAN beschrieben werden.

### Verbessert
- Explizite Zuhause-Auswahl, wenn das aktuelle WLAN keinem gespeicherten Zuhause zugeordnet ist.`;

const SIMULATED_CHANGELOG_LINES = parseReleaseChangelogLines(SIMULATED_CHANGELOG_MARKDOWN);

const SIMULATED_LATEST_RELEASE: ReleaseUpdateInfo = {
  versionName: '1.3.1',
  tagName: 'v1.3.1',
  releaseName: 'LeavingCheck v1.3.1',
  releaseNotes:
    SIMULATED_CHANGELOG_LINES.filter((line) => !line.isSectionHeader)
      .slice(0, 2)
      .map((line) => line.text)
      .join(' · ')
      .slice(0, 220),
  changelogLines: SIMULATED_CHANGELOG_LINES,
  apkFileName: 'leavingCheck_1.3.1.apk',
  apkSizeBytes: Math.round(7.7 * 1024 * 1024),
  htmlUrl: 'https://github.com/raphuchur/LeavingCheck/releases',
};

function buildBlankTagDetailsForUid(uidHex: string): NfcTagDetails {
  const bytes = uidHex.split(':').filter(Boolean);
  return {
    uidHex,
    uidByteLength: bytes.length || 7,
    manufacturer: 'NXP Semiconductors',
    chipModel: 'NTAG215',
    nfcForumType: 'NFC Forum Type 2',
    usedBytes: 0,
    maxBytes: 504,
    isWritable: true,
    canMakeReadOnly: true,
    isNdefFormatted: false,
    technologies: ['NfcA', 'MifareUltralight', 'NdefFormatable'],
    atqaHex: '0x44 0x00',
    sakHex: '0x00',
    maxTransceiveLength: 253,
    ndefRecordCount: 0,
    records: [],
    leavingCheckFormatVersion: null,
    leavingCheckItemIdPrefix: null,
    leavingCheckHomeKey: null,
    leavingCheckHomeName: null,
    leavingCheckItemTitle: null,
    leavingCheckWifiSsid: null,
    aarPackageName: null,
    inspectedAtEpochMillis: Date.now(),
  };
}

function compareSemVer(a: string, b: string): number {
  const toParts = (raw: string) =>
    raw
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((s) => Number.parseInt(s, 10) || 0);
  const pa = toParts(a);
  const pb = toParts(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va !== vb) return va > vb ? 1 : -1;
  }
  return 0;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `lc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isLegacySharedHomeKey(key: string | null | undefined): boolean {
  const clean = key?.trim().toLowerCase() ?? '';
  return clean.length < 4 || clean === LEGACY_SHARED_DEFAULT_KEY;
}

function createShareKey(): string {
  for (let i = 0; i < 6; i += 1) {
    const candidate = createId().replace(/-/g, '').slice(0, 8).toLowerCase();
    if (!isLegacySharedHomeKey(candidate)) return candidate;
  }
  return `h${Date.now().toString(36).slice(-7)}`;
}

function loadInitialHomes(): HomeProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HOMES);
    if (!raw) return DEFAULT_HOMES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((home: HomeProfile) =>
        isLegacySharedHomeKey(home.shareKey)
          ? { ...home, shareKey: createShareKey() }
          : home
      );
    }
  } catch {
    // Fallback
  }
  return DEFAULT_HOMES;
}

function loadInitialItems(homes: HomeProfile[]): CheckItem[] {
  const validHomeIds = new Set(homes.map((h) => h.id));
  const fallbackId = homes[0]?.id ?? MY_HOME_ID;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ITEMS);
    if (!raw) return DEFAULT_STARTER_ITEMS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => ({
        ...item,
        homeId: item.homeId && validHomeIds.has(item.homeId) ? item.homeId : fallbackId,
      }));
    }
  } catch {
    // Fallback
  }
  return DEFAULT_STARTER_ITEMS;
}

function loadInitialSettings(homes: HomeProfile[]): AppSettingsState {
  const fallbackId = homes[0]?.id ?? MY_HOME_ID;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS, activeHomeId: fallbackId };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const merged = { ...DEFAULT_SETTINGS, ...parsed };
      if (!homes.some((h) => h.id === merged.activeHomeId)) {
        merged.activeHomeId = fallbackId;
      }
      return merged;
    }
  } catch {
    // Fallback
  }
  return { ...DEFAULT_SETTINGS, activeHomeId: fallbackId };
}

function getNextAutoNfcIndex(items: CheckItem[], prefix: string): number {
  let max = 0;
  for (const item of items) {
    if (item.title.startsWith(prefix)) {
      const n = Number.parseInt(item.title.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) {
        max = n;
      }
    }
  }
  return max + 1;
}

function triggerHapticFeedback(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(55);
  }
}

function formatDateKey(nowMillis: number): string {
  const d = new Date(nowMillis);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hasReachedTimeOfDay(nowMillis: number, timeHHmm: string): boolean {
  const [hStr, mStr] = timeHHmm.split(':');
  const targetH = Number.parseInt(hStr ?? '4', 10);
  const targetM = Number.parseInt(mStr ?? '0', 10);
  if (Number.isNaN(targetH) || Number.isNaN(targetM)) return false;
  const d = new Date(nowMillis);
  return d.getHours() * 60 + d.getMinutes() >= targetH * 60 + targetM;
}

function matchesHomeWifi(home: HomeProfile, ssid: string | null): boolean {
  const clean = ssid?.trim();
  if (!clean) return false;
  return home.wifiSsids.some((s) => s.trim().toLowerCase() === clean.toLowerCase());
}

function matchesTagField(tagValue: string, localValue: string): boolean {
  const cleanTag = tagValue.replace(/[|\n]/g, ' ').trim();
  const cleanLocal = localValue.replace(/[|\n]/g, ' ').trim();
  if (cleanTag === cleanLocal) return true;
  return (
    cleanLocal.length > cleanTag.length &&
    cleanTag.length >= 6 &&
    cleanLocal.startsWith(cleanTag)
  );
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function trimToMaxUtf8Bytes(text: string, maxBytes: number): string {
  if (maxBytes <= 0) return '';
  let result = '';
  for (const ch of text) {
    if (utf8ByteLength(result + ch) > maxBytes) break;
    result += ch;
  }
  return result.trim();
}

function disambiguateHomeName(
  baseName: string,
  wifiSsid: string | null,
  existingHomes: HomeProfile[]
): string {
  const cleanBase = baseName.trim() || 'Zuhause';
  if (!existingHomes.some((h) => h.name.toLowerCase() === cleanBase.toLowerCase())) {
    return cleanBase;
  }
  const cleanWifi = wifiSsid?.trim() || null;
  if (cleanWifi) {
    const wifiCandidate = `${cleanBase} (${cleanWifi})`;
    if (!existingHomes.some((h) => h.name.toLowerCase() === wifiCandidate.toLowerCase())) {
      return wifiCandidate;
    }
  }
  for (let n = 2; n <= 99; n += 1) {
    const numbered = `${cleanBase} (${n})`;
    if (!existingHomes.some((h) => h.name.toLowerCase() === numbered.toLowerCase())) {
      return numbered;
    }
  }
  return `${cleanBase} (${createShareKey().slice(0, 4)})`;
}

function buildSimulatedNdefV3(
  itemId: string,
  homeShareKey: string,
  homeName: string,
  itemTitle: string,
  homeWifiSsid: string | null
): { byteCount: number; wifiSsidIncluded: string | null; wifiOmittedDueToSpace: boolean } {
  const MAX_NTAG213_BYTES = 137;
  const FIXED_NDEF_OVERHEAD = 79; // MIME (41B) + AAR (38B)
  const payloadBudget = MAX_NTAG213_BYTES - FIXED_NDEF_OVERHEAD; // 58B

  const cleanItemId = itemId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'item01';
  const cleanKey = homeShareKey.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toLowerCase() || createShareKey();
  const cleanHome = homeName.replace(/[|\n\r]/g, ' ').trim() || 'Zuhause';
  const cleanTitle = itemTitle.replace(/[|\n\r]/g, ' ').trim() || 'Check';
  const cleanWifi = homeWifiSsid?.replace(/[|\n\r]/g, '').trim() || null;

  const prefix = `3|${cleanItemId}|${cleanKey}|`;
  const prefixBytes = utf8ByteLength(prefix);

  // 1. Try fitting full homeName + itemTitle + full Wi-Fi SSID (never truncate SSID!)
  if (cleanWifi) {
    const fullWithWifi = `${prefix}${cleanHome}|${cleanTitle}|${cleanWifi}`;
    const fullBytes = utf8ByteLength(fullWithWifi);
    if (fullBytes <= payloadBudget) {
      return {
        byteCount: FIXED_NDEF_OVERHEAD + fullBytes,
        wifiSsidIncluded: cleanWifi,
        wifiOmittedDueToSpace: false,
      };
    }

    // 2. Gently trim overly long home/title while preserving full Wi-Fi SSID
    const wifiBytes = utf8ByteLength(cleanWifi);
    const remainingForNames = payloadBudget - prefixBytes - 2 - wifiBytes; // 2x '|'
    if (remainingForNames >= 14) {
      const homeBudget = Math.max(6, Math.min(utf8ByteLength(cleanHome), Math.floor(remainingForNames * 0.45)));
      const titleBudget = Math.max(8, remainingForNames - homeBudget);
      const trimmedHome = trimToMaxUtf8Bytes(cleanHome, homeBudget);
      const trimmedTitle = trimToMaxUtf8Bytes(cleanTitle, titleBudget);
      const fitted = `${prefix}${trimmedHome}|${trimmedTitle}|${cleanWifi}`;
      const fittedBytes = utf8ByteLength(fitted);
      if (trimmedHome.length >= 6 && trimmedTitle.length >= 8 && fittedBytes <= payloadBudget) {
        return {
          byteCount: FIXED_NDEF_OVERHEAD + fittedBytes,
          wifiSsidIncluded: cleanWifi,
          wifiOmittedDueToSpace: false,
        };
      }
    }
  }

  // 3. Omit Wi-Fi cleanly when NTAG213 space is too tight (no corrupted SSID)
  const remainingWithoutWifi = Math.max(12, payloadBudget - prefixBytes - 2);
  const homeBudget = Math.max(6, Math.min(utf8ByteLength(cleanHome), Math.floor(remainingWithoutWifi * 0.45)));
  const titleBudget = Math.max(6, remainingWithoutWifi - homeBudget);
  const finalHome = trimToMaxUtf8Bytes(cleanHome, homeBudget);
  const finalTitle = trimToMaxUtf8Bytes(cleanTitle, titleBudget);
  const payload = `${prefix}${finalHome}|${finalTitle}|`;
  return {
    byteCount: Math.min(MAX_NTAG213_BYTES, FIXED_NDEF_OVERHEAD + utf8ByteLength(payload)),
    wifiSsidIncluded: null,
    wifiOmittedDueToSpace: Boolean(cleanWifi),
  };
}

export function useLeavingCheckState() {
  const [homes, setHomes] = useState<HomeProfile[]>(loadInitialHomes);
  const [allItems, setAllItems] = useState<CheckItem[]>(() => loadInitialItems(loadInitialHomes()));
  const [settings, setSettings] = useState<AppSettingsState>(() =>
    loadInitialSettings(loadInitialHomes())
  );
  const [simulatedCurrentSsid, setSimulatedCurrentSsid] = useState<string | null>(
    () => loadInitialHomes()[0]?.wifiSsids[0] ?? 'FRITZ!Box-Zuhause'
  );
  const [permissions, setPermissions] = useState<WifiPermissionState>({
    fineLocationGranted: true,
    backgroundLocationGranted: true,
    nearbyWifiGranted: true,
    installPackagesGranted: true,
  });
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [tutorialTriggeredFromFirstLaunch, setTutorialTriggeredFromFirstLaunch] =
    useState<boolean>(false);
  const [activePermissionPromptMode, setActivePermissionPromptMode] =
    useState<PermissionPromptMode | null>(null);
  const [pendingUnknownNfcTag, setPendingUnknownNfcTag] = useState<PendingUnknownNfcTag | null>(
    null
  );
  const [pendingTagRewrite, setPendingTagRewrite] = useState<PendingTagRewrite | null>(null);
  const [nfcWriteState, setNfcWriteState] = useState<NfcWriteState>({ status: 'idle' });
  const [nfcInspectState, setNfcInspectState] = useState<NfcInspectState>({
    isActive: false,
    isReading: false,
    lastResult: null,
    matchedItemTitle: null,
    matchedHomeName: null,
    errorMessage: null,
  });
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [webNfcSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'NDEFReader' in window
  );
  const [webNfcActive, setWebNfcActive] = useState<boolean>(false);
  const [installedAppVersion, setInstalledAppVersion] = useState<string>(INITIAL_APP_VERSION);
  const [updateState, setUpdateState] = useState<AppUpdateState>({ status: 'idle' });
  const [cachedApkBytes, setCachedApkBytes] = useState<number>(0);
  const [pendingBackupImport, setPendingBackupImport] = useState<PendingBackupImport | null>(null);

  const i18n = useMemo(
    () => createTranslator(settings.languageCode),
    [settings.languageCode]
  );

  const snackbarTimerRef = useRef<number | null>(null);
  const downloadIntervalRef = useRef<number | null>(null);
  const homesRef = useRef<HomeProfile[]>(homes);
  const itemsRef = useRef<CheckItem[]>(allItems);
  const settingsRef = useRef<AppSettingsState>(settings);
  const simulatedCurrentSsidRef = useRef<string | null>(simulatedCurrentSsid);
  const nfcWriteStateRef = useRef<NfcWriteState>(nfcWriteState);
  const nfcInspectStateRef = useRef<NfcInspectState>(nfcInspectState);
  const pendingUnknownNfcTagRef = useRef<PendingUnknownNfcTag | null>(pendingUnknownNfcTag);
  const pendingTagRewriteRef = useRef<PendingTagRewrite | null>(pendingTagRewrite);
  const permissionsRef = useRef<WifiPermissionState>(permissions);
  const i18nRef = useRef<AppTranslator>(i18n);

  homesRef.current = homes;
  itemsRef.current = allItems;
  settingsRef.current = settings;
  simulatedCurrentSsidRef.current = simulatedCurrentSsid;
  nfcWriteStateRef.current = nfcWriteState;
  nfcInspectStateRef.current = nfcInspectState;
  pendingUnknownNfcTagRef.current = pendingUnknownNfcTag;
  pendingTagRewriteRef.current = pendingTagRewrite;
  permissionsRef.current = permissions;
  i18nRef.current = i18n;

  const activeHome = useMemo(
    () => homes.find((h) => h.id === settings.activeHomeId) ?? homes[0],
    [homes, settings.activeHomeId]
  );

  const items = useMemo(
    () => allItems.filter((item) => item.homeId === activeHome.id),
    [allItems, activeHome.id]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_HOMES, JSON.stringify(homes));
    } catch {
      // Ignore quota errors
    }
  }, [homes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(allItems));
    } catch {
      // Ignore quota errors
    }
  }, [allItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    return () => {
      if (downloadIntervalRef.current !== null) {
        window.clearInterval(downloadIntervalRef.current);
      }
    };
  }, []);

  const showSnackbar = useCallback((message: string) => {
    setSnackbarMessage(message);
    if (snackbarTimerRef.current !== null) {
      window.clearTimeout(snackbarTimerRef.current);
    }
    snackbarTimerRef.current = window.setTimeout(() => {
      setSnackbarMessage(null);
      snackbarTimerRef.current = null;
    }, 3600);
  }, []);

  const appendLog = useCallback((kind: ActivityLogEntry['kind'], message: string) => {
    setActivityLog((prev) => [
      { id: createId(), timestamp: Date.now(), kind, message },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const selectHome = useCallback(
    (homeId: string) => {
      const target = homesRef.current.find((h) => h.id === homeId);
      if (!target) return;
      setSettings((prev) => ({ ...prev, activeHomeId: homeId }));
      setPendingTagRewrite(null);
      setNfcWriteState({ status: 'idle' });
      appendLog('check', `Manuell gewechselt zu „${target.name}“`);
    },
    [appendLog]
  );

  const addHome = useCallback(
    (name: string, initialWifiSsid: string | null, addStarterItems: boolean = true) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      const cleanSsid = initialWifiSsid?.trim() || null;
      const created: HomeProfile = {
        id: createId(),
        shareKey: createShareKey(),
        name: cleanName,
        wifiSsids: cleanSsid ? [cleanSsid] : [],
        wasAwayFromWifi: false,
        leftWifiTimestamp: null,
        lastAutoResetTimestamp: null,
      };

      setHomes((prev) => [
        ...prev.map((home) =>
          cleanSsid
            ? {
                ...home,
                wifiSsids: home.wifiSsids.filter(
                  (s) => s.toLowerCase() !== cleanSsid.toLowerCase()
                ),
              }
            : home
        ),
        created,
      ]);

      if (addStarterItems) {
        const tr = i18nRef.current;
        const starter: CheckItem[] = [
          tr.t('defaults.starter_1'),
          tr.t('defaults.starter_2'),
          tr.t('defaults.starter_3'),
          tr.t('defaults.starter_4'),
        ].map((title) => ({
          id: createId(),
          homeId: created.id,
          title,
          nfcTagUid: null,
          isChecked: false,
          lastCheckedTimestamp: null,
        }));
        setAllItems((prev) => [...prev, ...starter]);
      }

      setSettings((prev) => ({ ...prev, activeHomeId: created.id }));
      setNfcWriteState({ status: 'idle' });
      showSnackbar(i18nRef.current.t('snackbar.home_added', { home: cleanName }));
      appendLog(
        'wifi',
        cleanSsid
          ? `Neues Zuhause „${cleanName}“ mit WLAN „${cleanSsid}“ angelegt`
          : `Neues Zuhause „${cleanName}“ angelegt`
      );
    },
    [appendLog, showSnackbar]
  );

  const renameHome = useCallback(
    (homeId: string, rawNewName: string) => {
      const cleanName = rawNewName.trim();
      if (!cleanName) return;
      const target = homesRef.current.find((h) => h.id === homeId);
      if (!target || target.name === cleanName) return;
      const oldName = target.name;

      setHomes((prev) =>
        prev.map((home) => {
          if (home.id !== homeId) return home;
          const nextPrevNames = [oldName, ...(home.previousNames ?? [])]
            .map((n) => n.trim())
            .filter((n, idx, arr) => n.length > 0 && n !== cleanName && arr.indexOf(n) === idx)
            .slice(0, 6);
          return { ...home, name: cleanName, previousNames: nextPrevNames };
        })
      );

      let linkedTagCount = 0;
      setAllItems((prev) =>
        prev.map((item) => {
          if (item.homeId === homeId && item.nfcTagUid) {
            linkedTagCount += 1;
            return {
              ...item,
              needsTagRewrite: true,
              writtenHomeName: item.writtenHomeName ?? oldName,
              writtenItemTitle: item.writtenItemTitle ?? item.title,
            };
          }
          return item;
        })
      );

      // Compute linked count synchronously from ref for immediate snackbar feedback
      const syncLinkedCount = itemsRef.current.filter(
        (item) => item.homeId === homeId && item.nfcTagUid !== null
      ).length;
      const effectiveCount = Math.max(linkedTagCount, syncLinkedCount);

      showSnackbar(
        i18nRef.current.t(
          effectiveCount > 0 ? 'snackbar.home_renamed_tags_hint' : 'snackbar.home_renamed'
        )
      );
      appendLog(
        'wifi',
        effectiveCount > 0
          ? `Zuhause „${oldName}“ → „${cleanName}“ umbenannt (${effectiveCount} NFC-Tag(s) zum Neubeschreiben vorgemerkt)`
          : `Zuhause „${oldName}“ → „${cleanName}“ umbenannt`
      );
    },
    [appendLog, showSnackbar]
  );

  const deleteHome = useCallback(
    (homeId: string) => {
      const currentHomes = homesRef.current;
      if (currentHomes.length <= 1) {
        showSnackbar(i18nRef.current.t('snackbar.home_min_one'));
        return;
      }
      const target = currentHomes.find((h) => h.id === homeId);
      if (!target) return;
      const remaining = currentHomes.filter((h) => h.id !== homeId);
      setHomes(remaining);
      setAllItems((prev) => prev.filter((item) => item.homeId !== homeId));
      setSettings((prev) => ({
        ...prev,
        activeHomeId: prev.activeHomeId === homeId ? remaining[0].id : prev.activeHomeId,
      }));
      setPendingTagRewrite(null);
      setNfcWriteState({ status: 'idle' });
      showSnackbar(i18nRef.current.t('snackbar.home_deleted'));
      appendLog('wifi', `Zuhause „${target.name}“ und dessen Checkliste entfernt`);
    },
    [appendLog, showSnackbar]
  );

  const addWifiSsidToHome = useCallback(
    (homeId: string, rawSsid: string) => {
      const cleanSsid = rawSsid.trim();
      if (!cleanSsid) return;
      const targetHome = homesRef.current.find((h) => h.id === homeId);
      if (!targetHome) return;

      const prevPrimary = targetHome.wifiSsids[0] ?? null;
      const filteredTarget = targetHome.wifiSsids.filter(
        (s) => s.toLowerCase() !== cleanSsid.toLowerCase()
      );
      const nextTargetSsids = [...filteredTarget, cleanSsid];
      const nextPrimary = nextTargetSsids[0] ?? null;
      const primaryChanged = prevPrimary !== nextPrimary;

      const affectedHomeIds = new Set<string>();
      if (primaryChanged) affectedHomeIds.add(homeId);
      for (const home of homesRef.current) {
        if (
          home.id !== homeId &&
          home.wifiSsids[0]?.toLowerCase() === cleanSsid.toLowerCase()
        ) {
          affectedHomeIds.add(home.id);
        }
      }

      setHomes((prev) =>
        prev.map((home) => {
          const filtered = home.wifiSsids.filter(
            (s) => s.toLowerCase() !== cleanSsid.toLowerCase()
          );
          if (home.id === homeId) {
            return {
              ...home,
              wifiSsids: [...filtered, cleanSsid],
              wasAwayFromWifi: false,
              leftWifiTimestamp: null,
            };
          }
          return { ...home, wifiSsids: filtered };
        })
      );

      let linkedCount = 0;
      if (affectedHomeIds.size > 0) {
        linkedCount = itemsRef.current.filter(
          (item) => affectedHomeIds.has(item.homeId) && item.nfcTagUid !== null
        ).length;
        if (linkedCount > 0) {
          setAllItems((prev) =>
            prev.map((item) =>
              affectedHomeIds.has(item.homeId) && item.nfcTagUid
                ? { ...item, needsTagRewrite: true, tagWifiOmittedForSpace: false }
                : item
            )
          );
        }
      }

      showSnackbar(
        i18nRef.current.t(
          linkedCount > 0 ? 'snackbar.wifi_saved_tags_hint' : 'snackbar.wifi_saved',
          { ssid: cleanSsid }
        )
      );
      appendLog(
        'wifi',
        linkedCount > 0
          ? `Heim-WLAN „${cleanSsid}“ zu „${targetHome.name}“ hinzugefügt (${linkedCount} NFC-Tag(s) zum Aktualisieren vorgemerkt)`
          : `Heim-WLAN „${cleanSsid}“ zu „${targetHome.name}“ hinzugefügt`
      );
    },
    [appendLog, showSnackbar]
  );

  const removeWifiSsidFromHome = useCallback(
    (homeId: string, ssid: string) => {
      const targetHome = homesRef.current.find((h) => h.id === homeId);
      if (!targetHome) return;
      const prevPrimary = targetHome.wifiSsids[0] ?? null;
      const remaining = targetHome.wifiSsids.filter(
        (s) => s.toLowerCase() !== ssid.toLowerCase()
      );
      const nextPrimary = remaining[0] ?? null;
      const primaryChanged = prevPrimary !== nextPrimary;

      setHomes((prev) =>
        prev.map((home) => {
          if (home.id !== homeId) return home;
          const next = home.wifiSsids.filter((s) => s.toLowerCase() !== ssid.toLowerCase());
          return {
            ...home,
            wifiSsids: next,
            wasAwayFromWifi: next.length === 0 ? false : home.wasAwayFromWifi,
            leftWifiTimestamp: next.length === 0 ? null : home.leftWifiTimestamp,
          };
        })
      );

      if (primaryChanged) {
        setAllItems((prev) =>
          prev.map((item) =>
            item.homeId === homeId && item.nfcTagUid
              ? { ...item, needsTagRewrite: true, tagWifiOmittedForSpace: false }
              : item
          )
        );
      }

      showSnackbar(i18nRef.current.t('snackbar.wifi_removed', { ssid }));
      appendLog('wifi', `WLAN „${ssid}“ von „${targetHome.name}“ entfernt`);
    },
    [appendLog, showSnackbar]
  );

  const toggleItem = useCallback((id: string) => {
    const now = Date.now();
    setAllItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextChecked = !item.isChecked;
        return {
          ...item,
          isChecked: nextChecked,
          lastCheckedTimestamp: nextChecked ? now : item.lastCheckedTimestamp,
        };
      })
    );
  }, []);

  const addItem = useCallback(
    (title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const activeId = settingsRef.current.activeHomeId;
      const home = homesRef.current.find((h) => h.id === activeId) ?? homesRef.current[0];
      const newItem: CheckItem = {
        id: createId(),
        homeId: home.id,
        title: trimmed,
        nfcTagUid: null,
        isChecked: false,
        lastCheckedTimestamp: null,
      };
      setAllItems((prev) => [...prev, newItem]);
      appendLog('check', `Punkt „${trimmed}“ zu „${home.name}“ hinzugefügt`);
    },
    [appendLog]
  );

  const renameItem = useCallback(
    (id: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      const existing = itemsRef.current.find((i) => i.id === id);
      if (!existing || existing.title === trimmed) return;
      const oldTitle = existing.title;
      const parentHome =
        homesRef.current.find((h) => h.id === existing.homeId) ?? homesRef.current[0];
      const hasTag = Boolean(existing.nfcTagUid);

      setAllItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const nextPrevTitles = [oldTitle, ...(item.previousTitles ?? [])]
            .map((t) => t.trim())
            .filter((t, idx, arr) => t.length > 0 && t !== trimmed && arr.indexOf(t) === idx)
            .slice(0, 6);
          return {
            ...item,
            title: trimmed,
            previousTitles: nextPrevTitles,
            needsTagRewrite: hasTag ? true : item.needsTagRewrite,
            writtenHomeName: hasTag ? item.writtenHomeName ?? parentHome.name : item.writtenHomeName,
            writtenItemTitle: hasTag ? item.writtenItemTitle ?? oldTitle : item.writtenItemTitle,
          };
        })
      );
      if (hasTag) {
        showSnackbar(i18nRef.current.t('snackbar.item_renamed_tag_hint'));
        appendLog(
          'check',
          `Punkt „${oldTitle}“ → „${trimmed}“ umbenannt (verknüpfter NFC-Tag zum Neubeschreiben vorgemerkt)`
        );
      } else {
        appendLog('check', `Punkt „${oldTitle}“ → „${trimmed}“ umbenannt`);
      }
    },
    [appendLog, showSnackbar]
  );

  const deleteItem = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((item) => item.id === id);
      if (pendingTagRewriteRef.current?.itemId === id) {
        setPendingTagRewrite(null);
        setNfcWriteState({ status: 'idle' });
      }
      setAllItems((prev) => prev.filter((item) => item.id !== id));
      if (target) {
        appendLog('check', `Punkt „${target.title}“ gelöscht`);
      }
    },
    [appendLog]
  );

  const unlinkNfcTag = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((item) => item.id === id);
      if (pendingTagRewriteRef.current?.itemId === id) {
        setPendingTagRewrite(null);
        setNfcWriteState({ status: 'idle' });
      }
      setAllItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                nfcTagUid: null,
                nfcTagProgrammed: false,
                tagVersion: undefined,
                needsTagRewrite: false,
                writtenHomeName: null,
                writtenItemTitle: null,
                writtenWifiSsid: null,
                tagWifiOmittedForSpace: false,
                tagDetails: null,
              }
            : item
        )
      );
      showSnackbar(i18nRef.current.t('snackbar.nfc_unlinked'));
      if (target) {
        appendLog('nfc', `NFC-Sticker von „${target.title}“ gelöst`);
      }
    },
    [appendLog, showSnackbar]
  );

  const startNfcWrite = useCallback((item: CheckItem) => {
    const homeName =
      homesRef.current.find((h) => h.id === item.homeId)?.name ?? homesRef.current[0].name;
    setNfcInspectState((prev) => ({ ...prev, isActive: false, isReading: false }));
    setNfcWriteState({
      status: 'ready',
      itemId: item.id,
      itemTitle: item.title,
      homeName,
    });
  }, []);

  const createItemAndStartNfcWrite = useCallback(
    (title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const activeId = settingsRef.current.activeHomeId;
      const home = homesRef.current.find((h) => h.id === activeId) ?? homesRef.current[0];
      const created: CheckItem = {
        id: createId(),
        homeId: home.id,
        title: trimmed,
        nfcTagUid: null,
        nfcTagProgrammed: false,
        tagDetails: null,
        isChecked: false,
        lastCheckedTimestamp: null,
      };
      setAllItems((prev) => [...prev, created]);
      setNfcInspectState((prev) => ({ ...prev, isActive: false, isReading: false }));
      setNfcWriteState({
        status: 'ready',
        itemId: created.id,
        itemTitle: created.title,
        homeName: home.name,
      });
      appendLog(
        'check',
        `Punkt „${trimmed}“ (${home.name}) angelegt & für NFC-v3-Schreiben ausgewählt`
      );
    },
    [appendLog]
  );

  const cancelNfcWrite = useCallback(() => {
    setNfcWriteState({ status: 'idle' });
  }, []);

  const toggleNfcInspectMode = useCallback(() => {
    setNfcInspectState((prev) => {
      if (prev.isActive) {
        return { ...prev, isActive: false, isReading: false };
      }
      setNfcWriteState({ status: 'idle' });
      return { ...prev, isActive: true, isReading: false, errorMessage: null };
    });
  }, []);

  const stopNfcInspectMode = useCallback(() => {
    setNfcInspectState((prev) =>
      prev.isActive || prev.isReading ? { ...prev, isActive: false, isReading: false } : prev
    );
  }, []);

  const clearNfcInspectResult = useCallback(() => {
    setNfcInspectState((prev) => ({
      ...prev,
      lastResult: null,
      matchedItemTitle: null,
      matchedHomeName: null,
      errorMessage: null,
    }));
  }, []);

  const inspectTagDetails = useCallback(
    (details: NfcTagDetails) => {
      triggerHapticFeedback();
      const matchedItem =
        (details.uidHex
          ? itemsRef.current.find(
              (item) => item.nfcTagUid?.toUpperCase() === details.uidHex?.toUpperCase()
            )
          : undefined) ?? null;
      const matchedHome = matchedItem
        ? homesRef.current.find((h) => h.id === matchedItem.homeId) ?? null
        : null;

      setNfcInspectState((prev) => ({
        ...prev,
        isReading: false,
        lastResult: details,
        matchedItemTitle: matchedItem?.title ?? null,
        matchedHomeName: matchedHome?.name ?? null,
        errorMessage: null,
      }));
      showSnackbar(
        i18nRef.current.t('snackbar.nfc_inspected', {
          chip: details.chipModel ?? i18nRef.current.t('nfc.inspect_unknown'),
          uid: details.uidHex ?? '—',
        })
      );
      appendLog(
        'nfc',
        `Live-Inspektor: ${details.chipModel ?? 'NFC-Tag'} (${details.uidHex ?? '—'}) · ${details.usedBytes}/${details.maxBytes} B · ${details.records.length} NDEF-Record(s)`
      );
    },
    [appendLog, showSnackbar]
  );

  const manualResetAll = useCallback(() => {
    const activeId = settingsRef.current.activeHomeId;
    const home = homesRef.current.find((h) => h.id === activeId) ?? homesRef.current[0];
    setAllItems((prev) =>
      prev.map((item) => (item.homeId === home.id ? { ...item, isChecked: false } : item))
    );
    showSnackbar(i18nRef.current.t('snackbar.checklist_reset', { home: home.name }));
    appendLog('reset', `Manueller Reset für „${home.name}“ (Zeitstempel erhalten)`);
  }, [appendLog, showSnackbar]);

  const dismissPendingTagRewrite = useCallback(() => {
    setPendingTagRewrite(null);
    setNfcWriteState({ status: 'idle' });
  }, []);

  const handleNfcScan = useCallback(
    (
      rawUid: string,
      options?: { fromClosedApp?: boolean; sharedPayload?: SharedNfcTagPayload }
    ) => {
      const normalizedUid = rawUid.trim().toUpperCase();
      if (!normalizedUid) return;

      const writeState = nfcWriteStateRef.current;
      if (writeState.status === 'ready' && !options?.fromClosedApp && !options?.sharedPayload) {
        triggerHapticFeedback();
        const targetItem = itemsRef.current.find((i) => i.id === writeState.itemId);
        const targetHome =
          homesRef.current.find((h) => h.id === targetItem?.homeId) ?? homesRef.current[0];
        const finalTitle = targetItem?.title ?? writeState.itemTitle;
        const primaryWifi = targetHome.wifiSsids[0] ?? null;
        const built = buildSimulatedNdefV3(
          writeState.itemId,
          targetHome.shareKey,
          targetHome.name,
          finalTitle,
          primaryWifi
        );

        const builtDetails = buildSimulatedLeavingCheckTagDetails({
          uidHex: normalizedUid,
          chipModel:
            (targetItem?.tagDetails?.chipModel as 'NTAG213' | 'NTAG215' | 'NTAG216' | undefined) ??
            'NTAG215',
          version: 3,
          itemIdPrefix: writeState.itemId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'item01',
          homeShareKey: targetHome.shareKey,
          homeName: targetHome.name,
          itemTitle: finalTitle,
          wifiSsid: built.wifiSsidIncluded,
        });

        setAllItems((prev) =>
          prev.map((item) => {
            if (item.id === writeState.itemId) {
              return {
                ...item,
                nfcTagUid: normalizedUid,
                nfcTagProgrammed: true,
                tagVersion: 3,
                needsTagRewrite: false,
                writtenHomeName: targetHome.name,
                writtenItemTitle: finalTitle,
                writtenWifiSsid: built.wifiSsidIncluded,
                tagWifiOmittedForSpace: built.wifiOmittedDueToSpace,
                tagDetails: builtDetails,
              };
            }
            if (item.nfcTagUid?.toUpperCase() === normalizedUid) {
              return {
                ...item,
                nfcTagUid: null,
                nfcTagProgrammed: false,
                tagVersion: undefined,
                needsTagRewrite: false,
                writtenHomeName: null,
                writtenItemTitle: null,
                writtenWifiSsid: null,
                tagWifiOmittedForSpace: false,
                tagDetails: null,
              };
            }
            return item;
          })
        );

        const wasRewritePrompt = pendingTagRewriteRef.current?.itemId === writeState.itemId;
        const wasUnknownTagOfferWrite =
          pendingUnknownNfcTagRef.current?.step === 'offer_write' &&
          pendingUnknownNfcTagRef.current.linkedItem?.id === writeState.itemId;
        if (wasRewritePrompt) {
          setPendingTagRewrite(null);
          setNfcWriteState({ status: 'idle' });
          if (built.wifiSsidIncluded) {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_tag_updated_wifi', {
                title: finalTitle,
                home: targetHome.name,
                wifi: built.wifiSsidIncluded,
              })
            );
          } else if (built.wifiOmittedDueToSpace) {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_tag_updated_no_wifi_space', {
                title: finalTitle,
                home: targetHome.name,
              })
            );
          } else {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_tag_updated', {
                title: finalTitle,
                home: targetHome.name,
              })
            );
          }
          appendLog(
            'nfc',
            `NFC-Tag (${normalizedUid}) auf v3 für „${finalTitle}“ (${targetHome.name}${
              built.wifiSsidIncluded ? ` · WLAN ${built.wifiSsidIncluded}` : ''
            }) aktualisiert (${built.byteCount} Bytes)`
          );
        } else if (wasUnknownTagOfferWrite) {
          setPendingUnknownNfcTag(null);
          setNfcWriteState({ status: 'idle' });
          if (built.wifiSsidIncluded) {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_written_wifi', {
                title: finalTitle,
                home: targetHome.name,
                wifi: built.wifiSsidIncluded,
              })
            );
          } else if (built.wifiOmittedDueToSpace) {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_written_no_wifi_space', {
                title: finalTitle,
                home: targetHome.name,
              })
            );
          } else {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_written', {
                title: finalTitle,
                home: targetHome.name,
              })
            );
          }
          appendLog(
            'nfc',
            `Neuer Tag (${normalizedUid}) direkt im v3-Format (${built.byteCount} Bytes) + AAR für „${finalTitle}“ (${targetHome.name}${
              built.wifiSsidIncluded ? ` · WLAN ${built.wifiSsidIncluded}` : ''
            }) beschrieben`
          );
        } else {
          setNfcWriteState({
            status: 'success',
            itemTitle: finalTitle,
            homeName: targetHome.name,
            tagUidHex: normalizedUid,
            byteCount: built.byteCount,
            wifiSsidIncluded: built.wifiSsidIncluded,
            wifiOmittedDueToSpace: built.wifiOmittedDueToSpace,
          });
          if (built.wifiSsidIncluded) {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_written_wifi', {
                title: finalTitle,
                home: targetHome.name,
                wifi: built.wifiSsidIncluded,
              })
            );
          } else if (built.wifiOmittedDueToSpace) {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_written_no_wifi_space', {
                title: finalTitle,
                home: targetHome.name,
              })
            );
          } else {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_written', {
                title: finalTitle,
                home: targetHome.name,
              })
            );
          }
          appendLog(
            'nfc',
            `Tag (${normalizedUid}) im v3-Format (${built.byteCount} Bytes) + AAR für „${finalTitle}“ (${targetHome.name}${
              built.wifiSsidIncluded ? ` · WLAN ${built.wifiSsidIncluded}` : ''
            }) beschrieben`
          );
        }
        return;
      }

      const now = Date.now();
      const currentHomes = homesRef.current;
      const currentItems = itemsRef.current;
      const currentActiveId = settingsRef.current.activeHomeId;
      const payload = options?.sharedPayload;

      // Live-Scan-Inspektor im NFC-Reiter: liest Tag aus, ohne abzuhaken oder zu verändern
      if (nfcInspectStateRef.current.isActive) {
        const matchedExisting = currentItems.find(
          (item) => item.nfcTagUid?.toUpperCase() === normalizedUid
        );
        const matchedHome = matchedExisting
          ? currentHomes.find((h) => h.id === matchedExisting.homeId) ?? currentHomes[0]
          : currentHomes.find((h) => h.id === currentActiveId) ?? currentHomes[0];
        const inspectedDetails: NfcTagDetails = payload
          ? buildSimulatedLeavingCheckTagDetails({
              uidHex: normalizedUid,
              chipModel: 'NTAG215',
              version: payload.version ?? 3,
              itemIdPrefix: payload.itemIdPrefix ?? 'shared',
              homeShareKey: payload.homeShareKey,
              homeName: payload.homeName,
              itemTitle: payload.itemTitle,
              wifiSsid: payload.wifiSsid ?? null,
              inspectedAtEpochMillis: now,
            })
          : matchedExisting?.tagDetails
            ? { ...matchedExisting.tagDetails, inspectedAtEpochMillis: now }
            : matchedExisting
              ? buildSimulatedLeavingCheckTagDetails({
                  uidHex: normalizedUid,
                  chipModel: 'NTAG213',
                  version: matchedExisting.tagVersion ?? (matchedExisting.nfcTagProgrammed ? 3 : 1),
                  itemIdPrefix: matchedExisting.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6),
                  homeShareKey: matchedHome.shareKey,
                  homeName: matchedExisting.writtenHomeName ?? matchedHome.name,
                  itemTitle: matchedExisting.writtenItemTitle ?? matchedExisting.title,
                  wifiSsid: matchedExisting.writtenWifiSsid ?? null,
                  inspectedAtEpochMillis: now,
                })
              : {
                  uidHex: normalizedUid,
                  uidByteLength: normalizedUid.split(':').length,
                  manufacturer: normalizedUid.startsWith('04:') ? 'NXP Semiconductors' : null,
                  chipModel: 'NTAG213',
                  nfcForumType: 'NFC Forum Type 2',
                  usedBytes: 0,
                  maxBytes: 137,
                  isWritable: true,
                  canMakeReadOnly: true,
                  isNdefFormatted: false,
                  technologies: ['NfcA', 'MifareUltralight', 'NdefFormatable'],
                  atqaHex: '0x44 0x00',
                  sakHex: '0x00',
                  maxTransceiveLength: 253,
                  ndefRecordCount: 0,
                  records: [],
                  leavingCheckFormatVersion: null,
                  leavingCheckItemIdPrefix: null,
                  leavingCheckHomeKey: null,
                  leavingCheckHomeName: null,
                  leavingCheckItemTitle: null,
                  leavingCheckWifiSsid: null,
                  aarPackageName: null,
                  inspectedAtEpochMillis: now,
                };

        inspectTagDetails(inspectedDetails);
        return;
      }

      triggerHapticFeedback();

      // 1. Offline-v3 / v2 Partner- oder Fremdwohnungs-Tag auflösen
      if (payload) {
        const payloadVersion = payload.version ?? 3;
        const payloadWifi = payload.wifiSsid?.trim() || null;
        const isLegacyKey = isLegacySharedHomeKey(payload.homeShareKey);
        const outdatedTagFormat = payloadVersion < 3 || isLegacyKey;

        let updatedHomes = currentHomes;
        let createdHome = false;
        let wifiAddedToHome: string | null = null;

        // WICHTIG: Niemals anhand eines gleichen Namens (z.B. „Mein Zuhause“) mit einer
        // fremden Wohnung kollidieren! Match nur über eindeutigen shareKey, bekannte UID
        // oder identisches Heim-WLAN.
        const existingItemByUid = currentItems.find(
          (item) => item.nfcTagUid?.toUpperCase() === normalizedUid
        );

        let targetHome: HomeProfile | undefined;
        if (!isLegacyKey) {
          targetHome = currentHomes.find(
            (h) => h.shareKey.toLowerCase() === payload.homeShareKey.toLowerCase()
          );
        } else if (existingItemByUid) {
          targetHome = currentHomes.find((h) => h.id === existingItemByUid.homeId);
        }
        if (!targetHome && payloadWifi) {
          targetHome = currentHomes.find((h) => matchesHomeWifi(h, payloadWifi));
        }

        if (!targetHome) {
          const safeHomeName = disambiguateHomeName(
            payload.homeName,
            payloadWifi,
            currentHomes
          );
          const wifiAlreadyClaimed =
            payloadWifi !== null &&
            currentHomes.some((h) => matchesHomeWifi(h, payloadWifi));
          const initialSsids = payloadWifi && !wifiAlreadyClaimed ? [payloadWifi] : [];
          if (initialSsids.length > 0) {
            wifiAddedToHome = initialSsids[0];
          }
          targetHome = {
            id: createId(),
            shareKey: isLegacyKey ? createShareKey() : payload.homeShareKey,
            name: safeHomeName,
            wifiSsids: initialSsids,
            wasAwayFromWifi: false,
            leftWifiTimestamp: null,
            lastAutoResetTimestamp: null,
          };
          updatedHomes = [...currentHomes, targetHome];
          createdHome = true;
          setHomes(updatedHomes);
        } else if (payloadWifi && !matchesHomeWifi(targetHome, payloadWifi)) {
          const claimedByOther = updatedHomes.some(
            (h) => h.id !== targetHome!.id && matchesHomeWifi(h, payloadWifi)
          );
          if (!claimedByOther) {
            targetHome = {
              ...targetHome,
              wifiSsids: [...targetHome.wifiSsids, payloadWifi],
            };
            updatedHomes = updatedHomes.map((h) => (h.id === targetHome!.id ? targetHome! : h));
            wifiAddedToHome = payloadWifi;
            setHomes(updatedHomes);
          }
        }

        const existingInHome =
          currentItems.find(
            (item) =>
              item.homeId === targetHome!.id &&
              (item.nfcTagUid?.toUpperCase() === normalizedUid ||
                item.title.toLowerCase() === payload.itemTitle.toLowerCase() ||
                (item.previousTitles ?? []).some((prevT) =>
                  matchesTagField(payload.itemTitle, prevT)
                ))
          ) ?? null;

        setSettings((prev) => ({ ...prev, activeHomeId: targetHome!.id }));

        if (existingInHome) {
          const homeNameDiffers = !matchesTagField(payload.homeName, targetHome.name);
          const itemTitleDiffers = !matchesTagField(payload.itemTitle, existingInHome.title);
          const tagHomeIsKnownOld = (targetHome.previousNames ?? []).some((prevName) =>
            matchesTagField(payload.homeName, prevName)
          );
          const tagItemIsKnownOld = (existingInHome.previousTitles ?? []).some((prevTitle) =>
            matchesTagField(payload.itemTitle, prevTitle)
          );
          const currentPrimaryWifi = targetHome.wifiSsids[0] ?? null;
          const wifiDiffers =
            (payloadWifi ?? '').toLowerCase() !== (currentPrimaryWifi ?? '').toLowerCase() &&
            !(
              existingInHome.tagWifiOmittedForSpace &&
              payloadWifi === null &&
              currentPrimaryWifi !== null
            );

          let finalHome = targetHome;
          let finalTitle = existingInHome.title;
          let finalPrevTitles = existingInHome.previousTitles ?? [];
          let finalNeedsRewrite = Boolean(existingInHome.needsTagRewrite);
          let syncedFromTag = Boolean(wifiAddedToHome);
          let outdatedHomeName: string | null = null;
          let outdatedItemTitle: string | null = null;
          let wifiUpdateNeeded = false;

          if (!homeNameDiffers && !itemTitleDiffers && !outdatedTagFormat && !wifiDiffers) {
            finalNeedsRewrite = false;
          } else if (
            outdatedTagFormat ||
            existingInHome.needsTagRewrite ||
            tagHomeIsKnownOld ||
            tagItemIsKnownOld ||
            wifiDiffers
          ) {
            finalNeedsRewrite = true;
            outdatedHomeName = homeNameDiffers ? payload.homeName : null;
            outdatedItemTitle = itemTitleDiffers ? payload.itemTitle : null;
            wifiUpdateNeeded = wifiDiffers;
          } else {
            // Tag was updated on another phone -> automatically adopt new local names!
            if (homeNameDiffers) {
              const nextPrevHomes = [targetHome.name, ...(targetHome.previousNames ?? [])]
                .map((n) => n.trim())
                .filter(
                  (n, idx, arr) => n.length > 0 && n !== payload.homeName && arr.indexOf(n) === idx
                )
                .slice(0, 6);
              finalHome = {
                ...targetHome,
                name: payload.homeName,
                previousNames: nextPrevHomes,
              };
              updatedHomes = updatedHomes.map((h) => (h.id === finalHome.id ? finalHome : h));
              setHomes(updatedHomes);
              syncedFromTag = true;
            }
            if (itemTitleDiffers) {
              finalPrevTitles = [existingInHome.title, ...(existingInHome.previousTitles ?? [])]
                .map((t) => t.trim())
                .filter(
                  (t, idx, arr) =>
                    t.length > 0 && t !== payload.itemTitle && arr.indexOf(t) === idx
                )
                .slice(0, 6);
              finalTitle = payload.itemTitle;
              syncedFromTag = true;
            }
            finalNeedsRewrite = false;
          }

          setAllItems((prev) =>
            prev.map((item) =>
              item.id === existingInHome.id
                ? {
                    ...item,
                    title: finalTitle,
                    previousTitles: finalPrevTitles,
                    isChecked: true,
                    lastCheckedTimestamp: now,
                    nfcTagUid: normalizedUid,
                    nfcTagProgrammed: true,
                    tagVersion: payloadVersion,
                    needsTagRewrite: finalNeedsRewrite,
                    writtenHomeName: payload.homeName,
                    writtenItemTitle: payload.itemTitle,
                    writtenWifiSsid: payloadWifi,
                  }
                : item.nfcTagUid?.toUpperCase() === normalizedUid
                  ? {
                      ...item,
                      nfcTagUid: null,
                      nfcTagProgrammed: false,
                      tagVersion: undefined,
                      needsTagRewrite: false,
                      writtenHomeName: null,
                      writtenItemTitle: null,
                      writtenWifiSsid: null,
                      tagWifiOmittedForSpace: false,
                    }
                  : item
            )
          );

          if (finalNeedsRewrite) {
            setPendingTagRewrite({
              itemId: existingInHome.id,
              itemTitle: finalTitle,
              homeId: finalHome.id,
              homeName: finalHome.name,
              tagUidHex: normalizedUid,
              outdatedTagHomeName: outdatedHomeName,
              outdatedTagItemTitle: outdatedItemTitle,
              outdatedTagFormat,
              outdatedTagWifiSsid: payloadWifi,
              wifiUpdateNeeded,
              targetWifiSsid: finalHome.wifiSsids[0] ?? null,
            });
            setNfcWriteState({
              status: 'ready',
              itemId: existingInHome.id,
              itemTitle: finalTitle,
              homeName: finalHome.name,
            });
            appendLog(
              'nfc',
              `Veralteter Tag (${normalizedUid}) abgehakt → Dialog zum sofortigen v3-Upgrade geöffnet`
            );
          } else if (syncedFromTag) {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_synced_from_tag', {
                title: finalTitle,
                home: finalHome.name,
              })
            );
            appendLog(
              'nfc',
              `Aktualisierter Partner-Tag (${normalizedUid}) → abgehakt & Daten („${finalTitle}“ · ${finalHome.name}) automatisch übernommen`
            );
          } else {
            showSnackbar(
              i18nRef.current.t('snackbar.nfc_checked', {
                title: finalTitle,
                homeSuffix: ` (${finalHome.name})`,
              })
            );
            appendLog(
              'nfc',
              `Offline-v3-Tag (${normalizedUid}) → Zuhause „${finalHome.name}“ aktiviert & „${finalTitle}“ abgehakt`
            );
          }
        } else {
          const created: CheckItem = {
            id: createId(),
            homeId: targetHome.id,
            title: payload.itemTitle,
            nfcTagUid: normalizedUid,
            nfcTagProgrammed: true,
            tagVersion: payloadVersion,
            needsTagRewrite: outdatedTagFormat,
            writtenHomeName: payload.homeName,
            writtenItemTitle: payload.itemTitle,
            writtenWifiSsid: payloadWifi,
            isChecked: true,
            lastCheckedTimestamp: now,
          };
          setAllItems((prev) => [...prev, created]);

          if (outdatedTagFormat) {
            setPendingTagRewrite({
              itemId: created.id,
              itemTitle: created.title,
              homeId: targetHome.id,
              homeName: targetHome.name,
              tagUidHex: normalizedUid,
              outdatedTagHomeName: null,
              outdatedTagItemTitle: null,
              outdatedTagFormat: true,
              outdatedTagWifiSsid: payloadWifi,
              wifiUpdateNeeded: Boolean(targetHome.wifiSsids[0] && !payloadWifi),
              targetWifiSsid: targetHome.wifiSsids[0] ?? null,
            });
            setNfcWriteState({
              status: 'ready',
              itemId: created.id,
              itemTitle: created.title,
              homeName: targetHome.name,
            });
          } else {
            showSnackbar(
              createdHome
                ? wifiAddedToHome
                  ? i18nRef.current.t('snackbar.nfc_shared_created_home_wifi', {
                      home: targetHome.name,
                      title: created.title,
                      wifi: wifiAddedToHome,
                    })
                  : i18nRef.current.t('snackbar.nfc_shared_created_home', {
                      home: targetHome.name,
                      title: created.title,
                    })
                : i18nRef.current.t('snackbar.nfc_shared_created_item', {
                    title: created.title,
                    home: targetHome.name,
                  })
            );
          }
          appendLog(
            'nfc',
            `Fremd-Tag (${normalizedUid}) offline dekodiert → ${
              createdHome
                ? `neues Zuhause „${targetHome.name}“${
                    wifiAddedToHome ? ` (WLAN „${wifiAddedToHome}“)` : ''
                  } + `
                : ''
            }„${created.title}“ angelegt & abgehakt`
          );
        }
        return;
      }

      // 2. Bekannter lokaler Sticker (wechselt automatisch ins richtige Zuhause!)
      const existing = currentItems.find(
        (item) => item.nfcTagUid?.toUpperCase() === normalizedUid
      );

      if (existing) {
        const targetHome =
          currentHomes.find((h) => h.id === existing.homeId) ?? currentHomes[0];
        const switchedHome = targetHome.id !== currentActiveId;
        if (switchedHome) {
          setSettings((prev) => ({ ...prev, activeHomeId: targetHome.id }));
        }
        setAllItems((prev) =>
          prev.map((item) =>
            item.id === existing.id
              ? {
                  ...item,
                  isChecked: true,
                  lastCheckedTimestamp: now,
                  tagDetails:
                    item.tagDetails ??
                    buildSimulatedLeavingCheckTagDetails({
                      uidHex: normalizedUid,
                      chipModel: 'NTAG213',
                      version: item.tagVersion ?? (item.nfcTagProgrammed ? 3 : 1),
                      itemIdPrefix: item.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6),
                      homeShareKey: targetHome.shareKey,
                      homeName: item.writtenHomeName ?? targetHome.name,
                      itemTitle: item.writtenItemTitle ?? item.title,
                      wifiSsid: item.writtenWifiSsid ?? null,
                      inspectedAtEpochMillis: now,
                    }),
                }
              : item
          )
        );

        const outdatedTagFormat =
          !existing.nfcTagProgrammed || (existing.tagVersion ?? 2) < 3;
        const writtenHome = existing.writtenHomeName ?? targetHome.name;
        const writtenTitle = existing.writtenItemTitle ?? existing.title;
        const writtenWifi = existing.writtenWifiSsid ?? null;
        const currentPrimaryWifi = targetHome.wifiSsids[0] ?? null;

        const homeNameDiffers = !matchesTagField(writtenHome, targetHome.name);
        const itemTitleDiffers = !matchesTagField(writtenTitle, existing.title);
        const wifiUpdateNeeded =
          (writtenWifi ?? '').toLowerCase() !== (currentPrimaryWifi ?? '').toLowerCase() &&
          !(
            existing.tagWifiOmittedForSpace &&
            writtenWifi === null &&
            currentPrimaryWifi !== null
          );

        if (
          existing.needsTagRewrite ||
          outdatedTagFormat ||
          homeNameDiffers ||
          itemTitleDiffers ||
          wifiUpdateNeeded
        ) {
          setPendingTagRewrite({
            itemId: existing.id,
            itemTitle: existing.title,
            homeId: targetHome.id,
            homeName: targetHome.name,
            tagUidHex: normalizedUid,
            outdatedTagHomeName: homeNameDiffers ? writtenHome : null,
            outdatedTagItemTitle: itemTitleDiffers ? writtenTitle : null,
            outdatedTagFormat,
            outdatedTagWifiSsid: writtenWifi,
            wifiUpdateNeeded,
            targetWifiSsid: currentPrimaryWifi,
          });
          setNfcWriteState({
            status: 'ready',
            itemId: existing.id,
            itemTitle: existing.title,
            homeName: targetHome.name,
          });
          appendLog(
            'nfc',
            `Sticker (${normalizedUid}) abgehakt → Update auf v3${
              currentPrimaryWifi ? ` (+ WLAN „${currentPrimaryWifi}“)` : ''
            } im Hinweis-Dialog bereit`
          );
        } else {
          const homeTag = currentHomes.length > 1 ? ` (${targetHome.name})` : '';
          showSnackbar(
            i18nRef.current.t('snackbar.nfc_checked', {
              title: existing.title,
              homeSuffix: homeTag,
            })
          );
          appendLog(
            'nfc',
            options?.fromClosedApp
              ? `Hintergrund-Start per AAR (${normalizedUid}) → „${targetHome.name}“ geöffnet & „${existing.title}“ abgehakt`
              : `Bekannter Sticker (${normalizedUid}) → „${existing.title}“ (${targetHome.name}) bestätigt`
          );
        }
      } else {
        setPendingTagRewrite(null);
        const blankDetails = buildBlankTagDetailsForUid(normalizedUid);
        const detectedWifi = permissionsRef.current.fineLocationGranted
          ? simulatedCurrentSsidRef.current?.trim() || null
          : null;
        const wifiMatchedHome = detectedWifi
          ? currentHomes.find((home) =>
              home.wifiSsids.some((s) => s.trim().toLowerCase() === detectedWifi.toLowerCase())
            ) ?? null
          : null;
        const autoSelectedHome =
          wifiMatchedHome ?? (currentHomes.length === 1 ? currentHomes[0] : null);

        if (autoSelectedHome) {
          const untaggedInHome = currentItems.filter(
            (item) => item.homeId === autoSelectedHome.id && !item.nfcTagUid
          );
          if (untaggedInHome.length > 0) {
            setPendingUnknownNfcTag({
              tagUidHex: normalizedUid,
              tagDetails: blankDetails,
              detectedWifiSsid: detectedWifi,
              wifiMatchedHomeId: wifiMatchedHome?.id ?? null,
              selectedHomeId: autoSelectedHome.id,
              step: 'choose_action',
              linkedItem: null,
              linkedHome: null,
            });
            appendLog(
              'nfc',
              `Neuer Sticker (${normalizedUid}) → Zuhause „${autoSelectedHome.name}“${
                wifiMatchedHome && detectedWifi ? ` per WLAN „${detectedWifi}“` : ''
              } erkannt (${untaggedInHome.length} Prüfpunkt${
                untaggedInHome.length === 1 ? '' : 'e'
              } ohne Tag)`
            );
          } else {
            const autoPrefix = i18nRef.current.t('defaults.nfc_auto_prefix');
            const autoIndex = getNextAutoNfcIndex(
              currentItems.filter((item) => item.homeId === autoSelectedHome.id),
              autoPrefix
            );
            const created: CheckItem = {
              id: createId(),
              homeId: autoSelectedHome.id,
              title: `${autoPrefix}${autoIndex}`,
              nfcTagUid: normalizedUid,
              nfcTagProgrammed: false,
              needsTagRewrite: true,
              tagDetails: blankDetails,
              isChecked: false,
              lastCheckedTimestamp: null,
            };
            setAllItems((prev) => [...prev, created]);
            setSettings((prev) => ({ ...prev, activeHomeId: autoSelectedHome.id }));
            setPendingUnknownNfcTag({
              tagUidHex: normalizedUid,
              tagDetails: blankDetails,
              detectedWifiSsid: detectedWifi,
              wifiMatchedHomeId: wifiMatchedHome?.id ?? null,
              selectedHomeId: autoSelectedHome.id,
              step: 'name_direct',
              linkedItem: created,
              linkedHome: autoSelectedHome,
            });
            appendLog(
              'nfc',
              `Neuer Sticker (${normalizedUid}) → alle Prüfpunkte in „${autoSelectedHome.name}“ haben bereits einen Tag → „${created.title}“ direkt angelegt (Haken unverändert)`
            );
          }
        } else {
          setPendingUnknownNfcTag({
            tagUidHex: normalizedUid,
            tagDetails: blankDetails,
            detectedWifiSsid: detectedWifi,
            wifiMatchedHomeId: null,
            selectedHomeId: null,
            step: 'select_home',
            linkedItem: null,
            linkedHome: null,
          });
          appendLog(
            'nfc',
            `Neuer Sticker (${normalizedUid}) → ${
              detectedWifi
                ? `WLAN „${detectedWifi}“ keinem Zuhause zugeordnet`
                : 'kein bekanntes Heim-WLAN erkannt'
            } → Zuhause-Auswahl geöffnet`
          );
        }
      }
    },
    [appendLog, inspectTagDetails, showSnackbar]
  );

  const selectHomeForUnknownTag = useCallback(
    (homeId: string) => {
      const pending = pendingUnknownNfcTagRef.current;
      if (!pending) return;
      const targetHome = homesRef.current.find((h) => h.id === homeId);
      if (!targetHome) return;

      const homeItems = itemsRef.current.filter((item) => item.homeId === targetHome.id);
      const untagged = homeItems.filter((item) => !item.nfcTagUid);

      if (untagged.length > 0) {
        setPendingUnknownNfcTag({
          ...pending,
          selectedHomeId: targetHome.id,
          step: 'choose_action',
        });
        appendLog(
          'nfc',
          `Zuhause „${targetHome.name}“ für neuen Tag (${pending.tagUidHex}) gewählt (${untagged.length} ohne Tag)`
        );
      } else {
        const autoPrefix = i18nRef.current.t('defaults.nfc_auto_prefix');
        const autoIndex = getNextAutoNfcIndex(homeItems, autoPrefix);
        const created: CheckItem = {
          id: createId(),
          homeId: targetHome.id,
          title: `${autoPrefix}${autoIndex}`,
          nfcTagUid: pending.tagUidHex,
          nfcTagProgrammed: false,
          needsTagRewrite: true,
          tagDetails: pending.tagDetails ?? buildBlankTagDetailsForUid(pending.tagUidHex),
          isChecked: false,
          lastCheckedTimestamp: null,
        };
        setAllItems((prev) => [...prev, created]);
        setSettings((prev) => ({ ...prev, activeHomeId: targetHome.id }));
        setPendingUnknownNfcTag({
          ...pending,
          selectedHomeId: targetHome.id,
          step: 'name_direct',
          linkedItem: created,
          linkedHome: targetHome,
        });
        appendLog(
          'nfc',
          `Zuhause „${targetHome.name}“ gewählt (alle Prüfpunkte bereits mit Tag) → „${created.title}“ direkt angelegt`
        );
      }
    },
    [appendLog]
  );

  const backToHomeSelectForUnknownTag = useCallback(() => {
    const pending = pendingUnknownNfcTagRef.current;
    if (!pending || homesRef.current.length <= 1) return;
    setPendingUnknownNfcTag({
      ...pending,
      selectedHomeId: null,
      step: 'select_home',
    });
  }, []);

  const equipExistingItemWithUnknownTag = useCallback(
    (itemId: string) => {
      const pending = pendingUnknownNfcTagRef.current;
      if (!pending) return;
      const targetItem = itemsRef.current.find((item) => item.id === itemId);
      if (!targetItem) return;
      const targetHome =
        homesRef.current.find((h) => h.id === targetItem.homeId) ?? homesRef.current[0];
      const tagDetails = pending.tagDetails ?? buildBlankTagDetailsForUid(pending.tagUidHex);

      const updatedItem: CheckItem = {
        ...targetItem,
        nfcTagUid: pending.tagUidHex,
        nfcTagProgrammed: false,
        needsTagRewrite: true,
        tagDetails,
      };

      setAllItems((prev) =>
        prev.map((item) => {
          if (item.id === targetItem.id) return updatedItem;
          if (item.nfcTagUid?.toUpperCase() === pending.tagUidHex.toUpperCase()) {
            return {
              ...item,
              nfcTagUid: null,
              nfcTagProgrammed: false,
              tagVersion: undefined,
              needsTagRewrite: false,
              writtenHomeName: null,
              writtenItemTitle: null,
              writtenWifiSsid: null,
              tagWifiOmittedForSpace: false,
              tagDetails: null,
            };
          }
          return item;
        })
      );
      setSettings((prev) => ({ ...prev, activeHomeId: targetHome.id }));
      setNfcWriteState({
        status: 'ready',
        itemId: updatedItem.id,
        itemTitle: updatedItem.title,
        homeName: targetHome.name,
      });
      setPendingUnknownNfcTag({
        ...pending,
        selectedHomeId: targetHome.id,
        step: 'offer_write',
        linkedItem: updatedItem,
        linkedHome: targetHome,
      });
      showSnackbar(i18nRef.current.t('snackbar.nfc_linked_existing', { title: updatedItem.title }));
      appendLog(
        'nfc',
        `Tag (${pending.tagUidHex}) mit bestehendem Prüfpunkt „${updatedItem.title}“ (${targetHome.name}) verknüpft (Haken unverändert) → Beschreiben bereit`
      );
    },
    [appendLog, showSnackbar]
  );

  const createNewItemWithUnknownTag = useCallback(
    (title: string) => {
      const pending = pendingUnknownNfcTagRef.current;
      if (!pending || !pending.selectedHomeId) return;
      const targetHome =
        homesRef.current.find((h) => h.id === pending.selectedHomeId) ?? homesRef.current[0];
      const trimmed = title.trim();
      const autoPrefix = i18nRef.current.t('defaults.nfc_auto_prefix');
      const autoIndex = getNextAutoNfcIndex(
        itemsRef.current.filter((item) => item.homeId === targetHome.id),
        autoPrefix
      );
      const finalTitle = trimmed || `${autoPrefix}${autoIndex}`;
      const tagDetails = pending.tagDetails ?? buildBlankTagDetailsForUid(pending.tagUidHex);

      const created: CheckItem = {
        id: createId(),
        homeId: targetHome.id,
        title: finalTitle,
        nfcTagUid: pending.tagUidHex,
        nfcTagProgrammed: false,
        needsTagRewrite: true,
        tagDetails,
        isChecked: false,
        lastCheckedTimestamp: null,
      };

      setAllItems((prev) => [...prev, created]);
      setSettings((prev) => ({ ...prev, activeHomeId: targetHome.id }));
      setNfcWriteState({
        status: 'ready',
        itemId: created.id,
        itemTitle: created.title,
        homeName: targetHome.name,
      });
      setPendingUnknownNfcTag({
        ...pending,
        step: 'offer_write',
        linkedItem: created,
        linkedHome: targetHome,
      });
      showSnackbar(
        i18nRef.current.t('snackbar.nfc_created_unlinked_check', { title: created.title })
      );
      appendLog(
        'nfc',
        `Neuer Prüfpunkt „${created.title}“ (${targetHome.name}) mit Tag (${pending.tagUidHex}) angelegt (Haken offen) → Beschreiben bereit`
      );
    },
    [appendLog, showSnackbar]
  );

  const confirmDirectNewNfcItemName = useCallback(
    (title: string) => {
      const pending = pendingUnknownNfcTagRef.current;
      if (!pending || !pending.linkedItem) return;
      const targetItem = pending.linkedItem;
      const targetHome =
        pending.linkedHome ??
        homesRef.current.find((h) => h.id === targetItem.homeId) ??
        homesRef.current[0];
      const trimmed = title.trim();
      const finalTitle = trimmed || targetItem.title;

      if (trimmed && trimmed !== targetItem.title) {
        setAllItems((prev) =>
          prev.map((item) => (item.id === targetItem.id ? { ...item, title: trimmed } : item))
        );
      }

      const updatedItem: CheckItem = { ...targetItem, title: finalTitle };
      setNfcWriteState({
        status: 'ready',
        itemId: updatedItem.id,
        itemTitle: updatedItem.title,
        homeName: targetHome.name,
      });
      setPendingUnknownNfcTag({
        ...pending,
        step: 'offer_write',
        linkedItem: updatedItem,
        linkedHome: targetHome,
      });
      showSnackbar(
        i18nRef.current.t('snackbar.nfc_created_unlinked_check', { title: updatedItem.title })
      );
      appendLog(
        'nfc',
        `Direkt angelegter NFC-Prüfpunkt benannt: „${updatedItem.title}“ (${targetHome.name}) → Beschreiben bereit`
      );
    },
    [appendLog, showSnackbar]
  );

  const dismissUnknownNfcTagDialog = useCallback(() => {
    const pending = pendingUnknownNfcTagRef.current;
    if (!pending) return;
    setPendingUnknownNfcTag(null);

    if (pending.step === 'offer_write') {
      if (
        nfcWriteStateRef.current.status === 'ready' &&
        nfcWriteStateRef.current.itemId === pending.linkedItem?.id
      ) {
        setNfcWriteState({ status: 'idle' });
      }
      appendLog(
        'nfc',
        `Tag-Verknüpfung für „${pending.linkedItem?.title ?? pending.tagUidHex}“ abgeschlossen (Beschreiben später)`
      );
      return;
    }

    if (pending.step === 'name_direct' && pending.linkedItem) {
      const fallbackTitle = pending.linkedItem.title;
      showSnackbar(i18nRef.current.t('snackbar.nfc_kept_default', { title: fallbackTitle }));
      appendLog('nfc', `Benennung übersprungen → „${fallbackTitle}“ beibehalten`);
      return;
    }

    appendLog('nfc', `Zuordnung für unbekannten Tag (${pending.tagUidHex}) abgebrochen`);
  }, [appendLog, showSnackbar]);

  const toggleHomeWifiReset = useCallback(
    (enabled: boolean) => {
      setSettings((prev) => ({ ...prev, homeWifiResetEnabled: enabled }));
      appendLog('wifi', `Heim-WLAN-Rückkehr-Reset ${enabled ? 'aktiviert' : 'deaktiviert'}`);
    },
    [appendLog]
  );

  const setMinAwayMinutes = useCallback(
    (minutes: number) => {
      const safeMin = Math.max(0, minutes);
      setSettings((prev) => ({ ...prev, minAwayMinutesForReset: safeMin }));
      appendLog(
        'wifi',
        safeMin === 0
          ? 'Mindest-Abwesenheitszeit auf sofort (0 Min.) gestellt'
          : `Mindest-Abwesenheitszeit (Karenzzeit) auf ${safeMin} Min. gestellt`
      );
    },
    [appendLog]
  );

  const updateDailyTimeReset = useCallback(
    (enabled: boolean, timeHHmm?: string) => {
      setSettings((prev) => ({
        ...prev,
        dailyTimeResetEnabled: enabled,
        dailyResetTime: timeHHmm ?? prev.dailyResetTime,
      }));
      if (timeHHmm !== undefined) {
        appendLog('wifi', `Täglicher Uhrzeit-Reset auf ${timeHHmm} Uhr gestellt`);
      } else {
        appendLog('wifi', `Täglicher Uhrzeit-Reset ${enabled ? 'aktiviert' : 'deaktiviert'}`);
      }
    },
    [appendLog]
  );

  const setThemeMode = useCallback((mode: AppThemeMode) => {
    setSettings((prev) => ({ ...prev, themeMode: mode }));
  }, []);

  const setLanguageCode = useCallback(
    (languageCode: string) => {
      setSettings((prev) => ({ ...prev, languageCode }));
      appendLog('check', `Sprache gewechselt: ${languageCode}`);
    },
    [appendLog]
  );

  const evaluateAutoResetRules = useCallback(
    (ssidToEvaluate: string | null, sourceLabel: string, nowMillis: number = Date.now()) => {
      const currentSettings = settingsRef.current;
      const currentHomes = homesRef.current;
      const nextSettings: AppSettingsState = { ...currentSettings };
      let dailyResetTriggered = false;
      let resetHomeName: string | null = null;
      let resetHomeId: string | null = null;
      let switchedHomeName: string | null = null;
      let blockedShortAwayMsg: string | null = null;

      // 1. Täglicher Uhrzeit-Reset (alle Zuhause)
      if (currentSettings.dailyTimeResetEnabled) {
        const todayKey = formatDateKey(nowMillis);
        if (
          currentSettings.lastDailyResetDate !== todayKey &&
          hasReachedTimeOfDay(nowMillis, currentSettings.dailyResetTime)
        ) {
          nextSettings.lastDailyResetDate = todayKey;
          nextSettings.lastAutoResetTimestamp = nowMillis;
          dailyResetTriggered = true;
        }
      }

      // 2. Pro-Zuhause WLAN-Erkennung & Rückkehr-Reset mit Karenzzeit
      const effectiveSsid = permissions.fineLocationGranted ? ssidToEvaluate : null;
      const matchedHome =
        effectiveSsid !== null
          ? currentHomes.find((home) => matchesHomeWifi(home, effectiveSsid)) ?? null
          : null;

      if (matchedHome && matchedHome.id !== nextSettings.activeHomeId) {
        nextSettings.activeHomeId = matchedHome.id;
        switchedHomeName = matchedHome.name;
      }

      const nextHomes = currentHomes.map((home) => {
        if (home.wifiSsids.length === 0) return home;
        if (matchedHome && home.id === matchedHome.id) {
          let lastResetTs = home.lastAutoResetTimestamp;
          if (home.wasAwayFromWifi && currentSettings.homeWifiResetEnabled) {
            const elapsedMinutes =
              home.leftWifiTimestamp !== null
                ? Math.floor(Math.max(0, nowMillis - home.leftWifiTimestamp) / 60_000)
                : Number.MAX_SAFE_INTEGER;

            if (
              currentSettings.minAwayMinutesForReset === 0 ||
              elapsedMinutes >= currentSettings.minAwayMinutesForReset
            ) {
              lastResetTs = nowMillis;
              nextSettings.lastAutoResetTimestamp = nowMillis;
              resetHomeName = home.name;
              resetHomeId = home.id;
            } else {
              blockedShortAwayMsg = `Nur ${elapsedMinutes} Min. weg von „${home.name}“ (< ${currentSettings.minAwayMinutesForReset} Min. Karenzzeit) – Haken bleiben erhalten`;
              appendLog(
                'wifi',
                `${sourceLabel}: Rückkehr in „${home.name}“ nach ${elapsedMinutes} Min. (< ${currentSettings.minAwayMinutesForReset} Min.) → kein Reset`
              );
            }
          }
          return {
            ...home,
            wasAwayFromWifi: false,
            leftWifiTimestamp: null,
            lastAutoResetTimestamp: lastResetTs,
          };
        }

        // Dieses Zuhause ist aktuell NICHT verbunden -> Abwesenheitstimer starten
        return {
          ...home,
          wasAwayFromWifi: true,
          leftWifiTimestamp: home.leftWifiTimestamp ?? nowMillis,
        };
      });

      setHomes(nextHomes);
      setSettings(nextSettings);

      if (dailyResetTriggered) {
        setAllItems((prev) => prev.map((item) => ({ ...item, isChecked: false })));
        showSnackbar(i18nRef.current.t('snackbar.daily_reset_done'));
        appendLog(
          'reset',
          `${sourceLabel}: Täglicher Uhrzeit-Reset (${currentSettings.dailyResetTime} Uhr) → alle Zuhause zurückgesetzt`
        );
        return true;
      }

      if (resetHomeId && resetHomeName) {
        setAllItems((prev) =>
          prev.map((item) => (item.homeId === resetHomeId ? { ...item, isChecked: false } : item))
        );
        showSnackbar(i18nRef.current.t('snackbar.wifi_return_reset', { home: resetHomeName }));
        appendLog(
          'reset',
          `${sourceLabel}: Rückkehr ins WLAN „${effectiveSsid}“ → nur „${resetHomeName}“ zurückgesetzt`
        );
        return true;
      }

      if (blockedShortAwayMsg) {
        showSnackbar(blockedShortAwayMsg);
        return false;
      }

      if (switchedHomeName) {
        showSnackbar(i18nRef.current.t('snackbar.wifi_switched_home', { home: switchedHomeName }));
        appendLog(
          'wifi',
          `${sourceLabel}: WLAN „${effectiveSsid}“ erkannt → automatisch zu „${switchedHomeName}“ gewechselt`
        );
        return false;
      }

      if (!matchedHome) {
        appendLog(
          'wifi',
          `${sourceLabel}: Kein Heim-WLAN verbunden (${effectiveSsid ?? 'Mobilfunk'}) → Abwesenheitstimer aktiv (kein Reset unterwegs)`
        );
      } else {
        appendLog(
          'wifi',
          `${sourceLabel}: Weiterhin im WLAN „${effectiveSsid}“ (${matchedHome.name}) → kein Dauer-Reset`
        );
      }

      return false;
    },
    [appendLog, permissions.fineLocationGranted, showSnackbar]
  );

  const switchSimulatedNetwork = useCallback(
    (nextSsid: string | null) => {
      setSimulatedCurrentSsid(nextSsid);
      evaluateAutoResetRules(nextSsid, 'NetworkCallback');
    },
    [evaluateAutoResetRules]
  );

  const triggerWorkManagerCheck = useCallback(() => {
    if (!permissions.backgroundLocationGranted) {
      showSnackbar(i18nRef.current.t('snackbar.bg_location_missing'));
      appendLog(
        'wifi',
        'Hintergrund-Check (15 Min.): Hintergrund-Standort fehlt → SSID blockiert'
      );
      return;
    }
    evaluateAutoResetRules(simulatedCurrentSsid, 'Hintergrund-Check (15 Min.)');
  }, [
    appendLog,
    evaluateAutoResetRules,
    permissions.backgroundLocationGranted,
    showSnackbar,
    simulatedCurrentSsid,
  ]);

  const simulateShortTrashTrip = useCallback(() => {
    const currentSettings = settingsRef.current;
    const targetHome =
      homesRef.current.find((h) => h.id === currentSettings.activeHomeId) ?? homesRef.current[0];
    const homeSsid = targetHome.wifiSsids[0];
    if (!homeSsid) {
      showSnackbar(`Bitte zuerst ein Heim-WLAN für „${targetHome.name}“ hinterlegen`);
      return;
    }
    const now = Date.now();
    const shortAwayMinutes = Math.max(1, Math.min(3, currentSettings.minAwayMinutesForReset - 1));
    homesRef.current = homesRef.current.map((h) =>
      h.id === targetHome.id
        ? { ...h, wasAwayFromWifi: true, leftWifiTimestamp: now - shortAwayMinutes * 60_000 }
        : h
    );
    setSimulatedCurrentSsid(homeSsid);
    evaluateAutoResetRules(homeSsid, 'Kurz-Abwesenheit (Müll)', now);
  }, [evaluateAutoResetRules, showSnackbar]);

  const simulateFullTripReturn = useCallback(() => {
    const currentSettings = settingsRef.current;
    const targetHome =
      homesRef.current.find((h) => h.id === currentSettings.activeHomeId) ?? homesRef.current[0];
    const homeSsid = targetHome.wifiSsids[0];
    if (!homeSsid) {
      showSnackbar(`Bitte zuerst ein Heim-WLAN für „${targetHome.name}“ hinterlegen`);
      return;
    }
    if (!currentSettings.homeWifiResetEnabled) {
      showSnackbar('Aktiviere zuerst „Reset bei Rückkehr ins Heim-WLAN“ in den Einstellungen');
      return;
    }
    const now = Date.now();
    const awayMinutes = Math.max(currentSettings.minAwayMinutesForReset + 5, 15);
    homesRef.current = homesRef.current.map((h) =>
      h.id === targetHome.id
        ? { ...h, wasAwayFromWifi: true, leftWifiTimestamp: now - awayMinutes * 60_000 }
        : h
    );
    setSimulatedCurrentSsid(homeSsid);
    evaluateAutoResetRules(homeSsid, 'Rückkehr nach Ausflug', now);
  }, [evaluateAutoResetRules, showSnackbar]);

  const simulateDailyResetReached = useCallback(() => {
    const current = settingsRef.current;
    if (!current.dailyTimeResetEnabled) {
      showSnackbar('Aktiviere zuerst „Täglicher Reset zur festen Uhrzeit“ in den Einstellungen');
      return;
    }
    const [hStr, mStr] = current.dailyResetTime.split(':');
    const simulatedDate = new Date();
    simulatedDate.setHours(
      Number.parseInt(hStr ?? '4', 10),
      Number.parseInt(mStr ?? '0', 10) + 1,
      0,
      0
    );
    settingsRef.current = {
      ...current,
      lastDailyResetDate: null,
    };
    evaluateAutoResetRules(simulatedCurrentSsid, 'Uhrzeit-Simulation', simulatedDate.getTime());
  }, [evaluateAutoResetRules, showSnackbar, simulatedCurrentSsid]);

  const notifyWidgetOpenedApp = useCallback(() => {
    showSnackbar(`LeavingCheck (${activeHome.name}) über Widget geöffnet`);
    appendLog('check', `Homescreen-Widget („${activeHome.name}“) angetippt → App geöffnet`);
  }, [activeHome.name, appendLog, showSnackbar]);

  const startWebNfcListener = useCallback(async () => {
    if (!webNfcSupported) {
      showSnackbar('Web NFC wird nur in Android Chrome unterstützt – nutze den Simulator rechts');
      return;
    }
    try {
      const NdefReaderCtor = (
        window as unknown as {
          NDEFReader: new () => {
            scan: () => Promise<void>;
            onreading: ((event: { serialNumber?: string }) => void) | null;
          };
        }
      ).NDEFReader;
      const reader = new NdefReaderCtor();
      await reader.scan();
      setWebNfcActive(true);
      showSnackbar('Web NFC aktiv – halte jetzt einen NFC-Sticker ans Smartphone');
      reader.onreading = (event) => {
        if (event.serialNumber) {
          handleNfcScan(event.serialNumber);
        }
      };
    } catch {
      setWebNfcActive(false);
      showSnackbar('Web NFC konnte nicht gestartet werden (Berechtigung oder HTTPS prüfen)');
    }
  }, [handleNfcScan, showSnackbar, webNfcSupported]);

  const toggleAutoUpdateCheck = useCallback(
    (enabled: boolean) => {
      setSettings((prev) => ({ ...prev, autoUpdateCheckEnabled: enabled }));
      appendLog(
        'update',
        `Automatische Update-Prüfung (1× täglich) ${enabled ? 'aktiviert' : 'deaktiviert'}`
      );
    },
    [appendLog]
  );

  const clearDownloadTimer = useCallback(() => {
    if (downloadIntervalRef.current !== null) {
      window.clearInterval(downloadIntervalRef.current);
      downloadIntervalRef.current = null;
    }
  }, []);

  const checkForUpdatesManual = useCallback(async () => {
    clearDownloadTimer();
    setUpdateState({ status: 'checking' });
    appendLog('update', 'Prüfe GitHub Releases für raphuchur/LeavingCheck …');

    try {
      const response = await fetch(
        'https://api.github.com/repos/raphuchur/LeavingCheck/releases/latest',
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      const now = Date.now();
      setSettings((prev) => ({ ...prev, lastUpdateCheckTimestamp: now }));

      if (response.status === 404) {
        setCachedApkBytes(0);
        setUpdateState({ status: 'upToDate', currentVersion: installedAppVersion });
        appendLog('update', 'Noch kein öffentliches GitHub-Release gefunden (aktueller Stand)');
        return;
      }

      if (!response.ok) {
        setUpdateState({
          status: 'error',
          message:
            response.status === 403 || response.status === 429
              ? 'GitHub-Abfragelimit erreicht. Nutze alternativ den Simulator rechts.'
              : `GitHub-Antwort HTTP ${response.status} (Repo noch privat oder nicht erreichbar).`,
        });
        return;
      }

      const data = (await response.json()) as {
        tag_name?: string;
        name?: string;
        body?: string;
        html_url?: string;
        assets?: { name?: string; size?: number }[];
      };

      const remoteVersion = (data.tag_name ?? '').replace(/^v/i, '').trim();
      if (remoteVersion && compareSemVer(remoteVersion, installedAppVersion) > 0) {
        const apkAsset =
          data.assets?.find((a) => a.name?.toLowerCase().endsWith('.apk')) ?? null;
        const parsedChangelog = parseReleaseChangelogLines(data.body);
        const summaryNotes =
          parsedChangelog
            .filter((line) => !line.isSectionHeader)
            .slice(0, 2)
            .map((line) => line.text)
            .join(' · ')
            .slice(0, 220) || 'Neue Version auf GitHub verfügbar.';
        const release: ReleaseUpdateInfo = {
          versionName: remoteVersion,
          tagName: data.tag_name ?? `v${remoteVersion}`,
          releaseName: data.name || `LeavingCheck v${remoteVersion}`,
          releaseNotes: summaryNotes,
          changelogLines: parsedChangelog,
          apkFileName: apkAsset?.name ?? `leavingCheck_${remoteVersion}.apk`,
          apkSizeBytes: apkAsset?.size ?? SIMULATED_LATEST_RELEASE.apkSizeBytes,
          htmlUrl:
            data.html_url && data.html_url.startsWith('https://github.com/')
              ? data.html_url
              : SIMULATED_LATEST_RELEASE.htmlUrl,
        };
        setSettings((prev) => ({ ...prev, dismissedUpdateVersion: null }));
        setUpdateState({ status: 'available', release });
        appendLog('update', `Neues GitHub-Release v${remoteVersion} gefunden`);
      } else {
        setCachedApkBytes(0);
        setUpdateState({ status: 'upToDate', currentVersion: installedAppVersion });
        appendLog('update', `LeavingCheck v${installedAppVersion} ist aktuell (Cache: 0 Bytes)`);
      }
    } catch {
      setUpdateState({
        status: 'error',
        message: 'GitHub derzeit nicht erreichbar (offline oder blockiert).',
      });
      appendLog('update', 'Update-Check fehlgeschlagen (keine Verbindung)');
    }
  }, [appendLog, clearDownloadTimer, installedAppVersion]);

  const simulateUpdateAvailable = useCallback(() => {
    clearDownloadTimer();
    const now = Date.now();
    const nextRelease =
      compareSemVer(SIMULATED_LATEST_RELEASE.versionName, installedAppVersion) > 0
        ? SIMULATED_LATEST_RELEASE
        : {
            ...SIMULATED_LATEST_RELEASE,
            versionName: '1.3.2',
            tagName: 'v1.3.2',
            releaseName: 'LeavingCheck v1.3.2',
            apkFileName: 'leavingCheck_1.3.2.apk',
          };
    setSettings((prev) => ({
      ...prev,
      lastUpdateCheckTimestamp: now,
      dismissedUpdateVersion: null,
    }));
    setUpdateState({ status: 'available', release: nextRelease });
    appendLog(
      'update',
      `Simuliertes GitHub-Release v${nextRelease.versionName} erkannt → Update-Banner angezeigt`
    );
  }, [appendLog, clearDownloadTimer, installedAppVersion]);

  const simulateUpdateUpToDate = useCallback(() => {
    clearDownloadTimer();
    setCachedApkBytes(0);
    setSettings((prev) => ({ ...prev, lastUpdateCheckTimestamp: Date.now() }));
    setUpdateState({ status: 'upToDate', currentVersion: installedAppVersion });
    showSnackbar(i18nRef.current.t('snackbar.update_up_to_date', { version: installedAppVersion }));
    appendLog('update', `Update-Check: v${installedAppVersion} aktuell · Cache bereinigt (0 MB)`);
  }, [appendLog, clearDownloadTimer, installedAppVersion, showSnackbar]);

  const simulateUpdateOfflineError = useCallback(() => {
    clearDownloadTimer();
    setUpdateState({
      status: 'error',
      message: i18nRef.current.t('update.err_offline'),
    });
    appendLog('update', 'Update-Check: Offline-Fehler simuliert (Checkliste bleibt unberührt)');
  }, [appendLog, clearDownloadTimer]);

  const startApkDownload = useCallback(
    (release: ReleaseUpdateInfo) => {
      clearDownloadTimer();
      setCachedApkBytes(0);
      const totalBytes = release.apkSizeBytes;
      let progress = 0;

      setUpdateState({
        status: 'downloading',
        release,
        downloadedBytes: 0,
        totalBytes,
        progressPercent: 0,
      });
      appendLog(
        'update',
        `Cache geleert → lade ${release.apkFileName} direkt aus GitHub Releases …`
      );

      downloadIntervalRef.current = window.setInterval(() => {
        progress = Math.min(100, progress + 12);
        const downloaded = Math.round((totalBytes * progress) / 100);
        setCachedApkBytes(downloaded);

        if (progress >= 100) {
          clearDownloadTimer();
          setUpdateState({ status: 'readyToInstall', release });
          showSnackbar(
            i18nRef.current.t('snackbar.update_ready_install', { version: release.versionName })
          );
          appendLog(
            'update',
            `APK v${release.versionName} im Cache (${(totalBytes / (1024 * 1024)).toFixed(1)} MB) geprüft & bereit für FileProvider-Installer`
          );
        } else {
          setUpdateState({
            status: 'downloading',
            release,
            downloadedBytes: downloaded,
            totalBytes,
            progressPercent: progress,
          });
        }
      }, 200);
    },
    [appendLog, clearDownloadTimer, showSnackbar]
  );

  const cancelApkDownload = useCallback(() => {
    clearDownloadTimer();
    setCachedApkBytes(0);
    setUpdateState((prev) =>
      prev.status === 'downloading' ? { status: 'available', release: prev.release } : prev
    );
    showSnackbar(i18nRef.current.t('snackbar.download_cancelled'));
    appendLog('update', 'Download abgebrochen → .part-Datei sofort aus Cache gelöscht (0 MB)');
  }, [appendLog, clearDownloadTimer, showSnackbar]);

  const launchApkInstall = useCallback(() => {
    if (updateState.status !== 'readyToInstall') return;
    const targetVersion = updateState.release.versionName;
    setInstalledAppVersion(targetVersion);
    setCachedApkBytes(0);
    setUpdateState({ status: 'upToDate', currentVersion: targetVersion });
    showSnackbar(
      i18nRef.current.t('snackbar.update_installed_cleaned', { version: targetVersion })
    );
    appendLog(
      'update',
      `Android-Installer abgeschlossen (v${targetVersion}) → cleanupUnusedApks() löschte APK (Cache: 0 MB)`
    );
  }, [appendLog, showSnackbar, updateState]);

  const dismissUpdateBanner = useCallback(
    (versionName: string) => {
      clearDownloadTimer();
      const hadCachedApk = cachedApkBytes > 0;
      setCachedApkBytes(0);
      setSettings((prev) => ({ ...prev, dismissedUpdateVersion: versionName }));
      setUpdateState((prev) =>
        prev.status === 'readyToInstall' || prev.status === 'downloading'
          ? { status: 'available', release: prev.release }
          : prev
      );
      if (hadCachedApk) {
        showSnackbar(i18nRef.current.t('snackbar.update_dismissed_cleaned'));
        appendLog(
          'update',
          `Banner für v${versionName} ausgeblendet → ungenutzte Cache-APK gelöscht (0 MB)`
        );
      } else {
        appendLog('update', `Update-Banner für v${versionName} ausgeblendet`);
      }
    },
    [appendLog, cachedApkBytes, clearDownloadTimer, showSnackbar]
  );

  const saveBackupFile = useCallback(() => {
    try {
      const jsonText = buildLeavingCheckBackupJson(
        homesRef.current,
        itemsRef.current,
        settingsRef.current,
        installedAppVersion
      );
      const filename = getDefaultBackupFilename();
      downloadBackupFile(jsonText, filename);
      showSnackbar(i18nRef.current.t('snackbar.backup_saved'));
      appendLog(
        'check',
        `Backup „${filename}“ gespeichert (${homesRef.current.length} Zuhause, ${itemsRef.current.length} Prüfpunkte)`
      );
    } catch {
      showSnackbar(i18nRef.current.t('backup.err_write_failed'));
    }
  }, [appendLog, installedAppVersion, showSnackbar]);

  const shareBackup = useCallback(async () => {
    try {
      const jsonText = buildLeavingCheckBackupJson(
        homesRef.current,
        itemsRef.current,
        settingsRef.current,
        installedAppVersion
      );
      const filename = getDefaultBackupFilename();
      const outcome = await shareBackupFile(
        jsonText,
        filename,
        i18nRef.current.t('backup.share_chooser_title')
      );
      if (outcome === 'shared') {
        showSnackbar(i18nRef.current.t('snackbar.backup_shared'));
        appendLog('check', `Backup „${filename}“ über Teilen-Menü geteilt`);
      } else if (outcome === 'downloaded') {
        showSnackbar(i18nRef.current.t('snackbar.backup_saved'));
        appendLog('check', `Backup „${filename}“ heruntergeladen (Teilen-Fallback)`);
      }
    } catch {
      showSnackbar(i18nRef.current.t('backup.err_share_failed'));
    }
  }, [appendLog, installedAppVersion, showSnackbar]);

  const selectBackupFileText = useCallback(
    (rawText: string, fileSizeBytes?: number) => {
      if (typeof fileSizeBytes === 'number' && fileSizeBytes > 5 * 1024 * 1024) {
        showSnackbar(i18nRef.current.t('backup.err_too_large'));
        return;
      }
      const result = parseAndValidateBackupJson(rawText, i18nRef.current);
      if (!result.ok) {
        showSnackbar(result.error);
        return;
      }
      setPendingBackupImport(result.backup);
    },
    [showSnackbar]
  );

  const dismissPendingBackupImport = useCallback(() => {
    setPendingBackupImport(null);
  }, []);

  const confirmBackupImport = useCallback(
    (mode: BackupImportMode, applySettingsOnMerge: boolean) => {
      const backup = pendingBackupImport;
      if (!backup) return;
      setPendingBackupImport(null);
      setPendingTagRewrite(null);
      setNfcWriteState({ status: 'idle' });

      if (mode === 'replace') {
        const seenUids = new Set<string>();
        const cleanItems = backup.items.map((item) => {
          const uid = item.nfcTagUid?.trim().toUpperCase() || null;
          if (uid && seenUids.has(uid)) {
            return {
              ...item,
              nfcTagUid: null,
              nfcTagProgrammed: false,
              needsTagRewrite: false,
              tagWifiOmittedForSpace: false,
            };
          }
          if (uid) seenUids.add(uid);
          return { ...item, nfcTagUid: uid };
        });

        setHomes(backup.homes);
        setAllItems(cleanItems);
        setSettings((prev) => ({
          ...prev,
          activeHomeId: backup.settings.activeHomeId,
          homeWifiResetEnabled: backup.settings.homeWifiResetEnabled,
          minAwayMinutesForReset: backup.settings.minAwayMinutesForReset,
          dailyTimeResetEnabled: backup.settings.dailyTimeResetEnabled,
          dailyResetTime: backup.settings.dailyResetTime,
          themeMode: backup.settings.themeMode,
          languageCode: backup.settings.languageCode,
          autoUpdateCheckEnabled: backup.settings.autoUpdateCheckEnabled,
          lastDailyResetDate: null,
          lastAutoResetTimestamp: null,
          dismissedUpdateVersion: null,
        }));

        showSnackbar(
          i18nRef.current.t('snackbar.backup_imported_replace', {
            homes: backup.homes.length,
            items: cleanItems.length,
          })
        );
        appendLog(
          'reset',
          `Backup importiert (Alles ersetzt): ${backup.homes.length} Zuhause & ${cleanItems.length} Prüfpunkte`
        );
        return;
      }

      // MERGE mode
      const nextHomes: HomeProfile[] = homesRef.current.map((h) => ({
        ...h,
        wifiSsids: [...h.wifiSsids],
        previousNames: [...(h.previousNames ?? [])],
      }));
      const nextItems: CheckItem[] = itemsRef.current.map((i) => ({
        ...i,
        previousTitles: [...(i.previousTitles ?? [])],
      }));
      const importedHomeIdToLocal = new Map<string, string>();
      let addedHomes = 0;
      let addedItems = 0;

      for (const importedHome of backup.homes) {
        const importedKey = !isLegacySharedHomeKey(importedHome.shareKey)
          ? importedHome.shareKey
          : null;
        const matchIndex = nextHomes.findIndex(
          (local) =>
            (importedKey !== null &&
              local.shareKey.toLowerCase() === importedKey.toLowerCase()) ||
            importedHome.wifiSsids.some((ssid) => matchesHomeWifi(local, ssid)) ||
            local.id === importedHome.id
        );

        if (matchIndex >= 0) {
          const localHome = nextHomes[matchIndex];
          const otherWifis = new Set(
            nextHomes
              .filter((_, idx) => idx !== matchIndex)
              .flatMap((h) => h.wifiSsids)
              .map((s) => s.trim().toLowerCase())
          );
          const mergedWifis = [...localHome.wifiSsids];
          for (const ssid of importedHome.wifiSsids) {
            const clean = ssid.trim();
            const lower = clean.toLowerCase();
            if (
              clean &&
              !otherWifis.has(lower) &&
              !mergedWifis.some((existing) => existing.toLowerCase() === lower)
            ) {
              mergedWifis.push(clean);
            }
          }
          const mergedPrevNames = Array.from(
            new Set([
              ...(localHome.previousNames ?? []),
              ...(importedHome.previousNames ?? []),
            ])
          )
            .filter((n) => n && n !== localHome.name)
            .slice(0, 6);

          nextHomes[matchIndex] = {
            ...localHome,
            wifiSsids: mergedWifis,
            previousNames: mergedPrevNames,
          };
          importedHomeIdToLocal.set(importedHome.id, localHome.id);
        } else {
          const takenWifis = new Set(
            nextHomes.flatMap((h) => h.wifiSsids).map((s) => s.trim().toLowerCase())
          );
          const safeWifis = importedHome.wifiSsids.filter(
            (s) => !takenWifis.has(s.trim().toLowerCase())
          );
          const safeName = disambiguateHomeName(
            importedHome.name,
            safeWifis[0] ?? null,
            nextHomes
          );
          const safeId = nextHomes.some((h) => h.id === importedHome.id)
            ? createId()
            : importedHome.id;
          const created: HomeProfile = {
            ...importedHome,
            id: safeId,
            shareKey: importedKey ?? createShareKey(),
            name: safeName,
            wifiSsids: safeWifis,
            wasAwayFromWifi: false,
            leftWifiTimestamp: null,
            lastAutoResetTimestamp: null,
          };
          nextHomes.push(created);
          importedHomeIdToLocal.set(importedHome.id, created.id);
          addedHomes += 1;
        }
      }

      const fallbackHomeId = nextHomes[0].id;
      for (const importedItem of backup.items) {
        const targetHomeId = importedHomeIdToLocal.get(importedItem.homeId) ?? fallbackHomeId;
        const importedUid = importedItem.nfcTagUid?.trim().toUpperCase() || null;

        const matchIndex = nextItems.findIndex(
          (local) =>
            local.homeId === targetHomeId &&
            (local.id === importedItem.id ||
              (importedUid !== null &&
                local.nfcTagUid?.toUpperCase() === importedUid) ||
              local.title.toLowerCase() === importedItem.title.toLowerCase())
        );

        if (matchIndex >= 0) {
          const localItem = nextItems[matchIndex];
          const resolvedUid = localItem.nfcTagUid ?? importedUid;
          if (!localItem.nfcTagUid && importedUid) {
            for (let i = 0; i < nextItems.length; i += 1) {
              if (i !== matchIndex && nextItems[i].nfcTagUid?.toUpperCase() === importedUid) {
                nextItems[i] = {
                  ...nextItems[i],
                  nfcTagUid: null,
                  nfcTagProgrammed: false,
                  needsTagRewrite: false,
                  tagWifiOmittedForSpace: false,
                };
              }
            }
          }
          const mergedPrevTitles = Array.from(
            new Set([
              ...(localItem.previousTitles ?? []),
              ...(importedItem.previousTitles ?? []),
            ])
          )
            .filter((t) => t && t !== localItem.title)
            .slice(0, 6);
          const newestTs =
            localItem.lastCheckedTimestamp != null && importedItem.lastCheckedTimestamp != null
              ? Math.max(localItem.lastCheckedTimestamp, importedItem.lastCheckedTimestamp)
              : localItem.lastCheckedTimestamp ?? importedItem.lastCheckedTimestamp ?? null;

          nextItems[matchIndex] = {
            ...localItem,
            nfcTagUid: resolvedUid,
            nfcTagProgrammed: Boolean(resolvedUid),
            previousTitles: mergedPrevTitles,
            lastCheckedTimestamp: newestTs,
          };
        } else {
          if (importedUid) {
            for (let i = 0; i < nextItems.length; i += 1) {
              if (nextItems[i].nfcTagUid?.toUpperCase() === importedUid) {
                nextItems[i] = {
                  ...nextItems[i],
                  nfcTagUid: null,
                  nfcTagProgrammed: false,
                  needsTagRewrite: false,
                  tagWifiOmittedForSpace: false,
                };
              }
            }
          }
          const safeItemId = nextItems.some((i) => i.id === importedItem.id)
            ? createId()
            : importedItem.id;
          nextItems.push({
            ...importedItem,
            id: safeItemId,
            homeId: targetHomeId,
            nfcTagUid: importedUid,
          });
          addedItems += 1;
        }
      }

      setHomes(nextHomes);
      setAllItems(nextItems);
      if (applySettingsOnMerge) {
        setSettings((prev) => ({
          ...prev,
          homeWifiResetEnabled: backup.settings.homeWifiResetEnabled,
          minAwayMinutesForReset: backup.settings.minAwayMinutesForReset,
          dailyTimeResetEnabled: backup.settings.dailyTimeResetEnabled,
          dailyResetTime: backup.settings.dailyResetTime,
          themeMode: backup.settings.themeMode,
          languageCode: backup.settings.languageCode,
          autoUpdateCheckEnabled: backup.settings.autoUpdateCheckEnabled,
        }));
      }

      if (addedHomes > 0 || addedItems > 0) {
        showSnackbar(
          i18nRef.current.t('snackbar.backup_imported_merge', {
            homes: addedHomes,
            items: addedItems,
          })
        );
      } else {
        showSnackbar(
          i18nRef.current.t('snackbar.backup_imported_merge_updated', {
            homes: nextHomes.length,
            items: nextItems.length,
          })
        );
      }
      appendLog(
        'check',
        `Backup zusammengeführt (+${addedHomes} Zuhause, +${addedItems} Prüfpunkte · gesamt ${nextHomes.length}/${nextItems.length})`
      );
    },
    [appendLog, pendingBackupImport, showSnackbar]
  );

  const openTutorial = useCallback(() => {
    setTutorialTriggeredFromFirstLaunch(false);
    setShowTutorial(true);
  }, []);

  const completeTutorial = useCallback(() => {
    setShowTutorial(false);
    const currentPerms = permissionsRef.current;
    const allGranted =
      currentPerms.fineLocationGranted &&
      currentPerms.backgroundLocationGranted &&
      currentPerms.installPackagesGranted;
    const shouldPromptInitial =
      tutorialTriggeredFromFirstLaunch && (settingsRef.current.permissionPromptStage ?? 2) === 0;
    setTutorialTriggeredFromFirstLaunch(false);

    if (shouldPromptInitial) {
      if (allGranted) {
        setSettings((prev) => ({ ...prev, permissionPromptStage: 2 }));
      } else {
        setActivePermissionPromptMode('initial');
        appendLog('check', 'Tutorial abgeschlossen → Berechtigungs-Übersicht geöffnet');
      }
    }
  }, [appendLog, tutorialTriggeredFromFirstLaunch]);

  const openPermissionsDialog = useCallback(() => {
    setActivePermissionPromptMode('manual');
  }, []);

  const dismissPermissionPrompt = useCallback(() => {
    const mode = activePermissionPromptMode;
    if (!mode) return;
    setActivePermissionPromptMode(null);

    const currentPerms = permissionsRef.current;
    const allGranted =
      currentPerms.fineLocationGranted &&
      currentPerms.backgroundLocationGranted &&
      currentPerms.installPackagesGranted;

    if (mode === 'initial') {
      const nextStage: 1 | 2 = allGranted ? 2 : 1;
      setSettings((prev) => ({ ...prev, permissionPromptStage: nextStage }));
      appendLog(
        'check',
        allGranted
          ? 'Alle 3 Berechtigungen beim Erststart erteilt → abgeschlossen'
          : 'Erststart-Berechtigungen geschlossen → 1× Erinnerung beim nächsten Start vorgemerkt'
      );
    } else if (mode === 'follow_up') {
      setSettings((prev) => ({ ...prev, permissionPromptStage: 2 }));
      appendLog(
        'check',
        allGranted
          ? 'Fehlende Berechtigungen beim Neustart vervollständigt → abgeschlossen'
          : 'Einmalige Neustart-Erinnerung beendet → keine weiteren automatischen Nachfragen'
      );
    } else if (allGranted && (settingsRef.current.permissionPromptStage ?? 2) !== 2) {
      setSettings((prev) => ({ ...prev, permissionPromptStage: 2 }));
    }
  }, [activePermissionPromptMode, appendLog]);

  const simulateFirstAppLaunch = useCallback(() => {
    setPermissions({
      fineLocationGranted: false,
      backgroundLocationGranted: false,
      nearbyWifiGranted: false,
      installPackagesGranted: false,
    });
    setSettings((prev) => ({ ...prev, permissionPromptStage: 0 }));
    setActivePermissionPromptMode(null);
    setTutorialTriggeredFromFirstLaunch(true);
    setShowTutorial(true);
    appendLog('check', 'Erststart simuliert: Tutorial → danach Berechtigungs-Übersicht');
  }, [appendLog]);

  const simulateNextAppLaunch = useCallback(() => {
    setShowTutorial(false);
    setTutorialTriggeredFromFirstLaunch(false);
    const stage = settingsRef.current.permissionPromptStage ?? 2;
    const currentPerms = permissionsRef.current;
    const allGranted =
      currentPerms.fineLocationGranted &&
      currentPerms.backgroundLocationGranted &&
      currentPerms.installPackagesGranted;

    if (stage === 0) {
      if (allGranted) {
        setSettings((prev) => ({ ...prev, permissionPromptStage: 2 }));
        appendLog('check', 'App-Neustart simuliert: Alle Berechtigungen aktiv → kein Dialog');
      } else {
        setActivePermissionPromptMode('initial');
        appendLog('check', 'App-Neustart simuliert: Erststart-Berechtigungen geöffnet');
      }
      return;
    }

    if (stage === 1) {
      if (allGranted) {
        setSettings((prev) => ({ ...prev, permissionPromptStage: 2 }));
        showSnackbar(i18nRef.current.t('permissions.all_granted_note'));
        appendLog('check', 'Nächster App-Start: Alle Berechtigungen bereits erteilt → kein Dialog');
      } else {
        setActivePermissionPromptMode('follow_up');
        appendLog(
          'check',
          'Nächster App-Start: Einmalige Erinnerung für noch fehlende Berechtigungen geöffnet'
        );
      }
      return;
    }

    showSnackbar('Berechtigungs-Abfrage bereits abgeschlossen – kein erneuter Dialog.');
    appendLog('check', 'Nächster App-Start: Abfrage bereits abgeschlossen → bleibt ruhig');
  }, [appendLog, showSnackbar]);

  const resetDemoData = useCallback(() => {
    clearDownloadTimer();
    setHomes(DEFAULT_HOMES);
    setAllItems(DEFAULT_STARTER_ITEMS);
    setSettings(DEFAULT_SETTINGS);
    setPermissions({
      fineLocationGranted: true,
      backgroundLocationGranted: true,
      nearbyWifiGranted: true,
      installPackagesGranted: true,
    });
    setShowTutorial(false);
    setTutorialTriggeredFromFirstLaunch(false);
    setActivePermissionPromptMode(null);
    setSimulatedCurrentSsid(DEFAULT_HOMES[0].wifiSsids[0]);
    setPendingUnknownNfcTag(null);
    setPendingTagRewrite(null);
    setPendingBackupImport(null);
    setNfcWriteState({ status: 'idle' });
    setNfcInspectState({
      isActive: false,
      isReading: false,
      lastResult: null,
      matchedItemTitle: null,
      matchedHomeName: null,
      errorMessage: null,
    });
    setInstalledAppVersion(INITIAL_APP_VERSION);
    setUpdateState({ status: 'idle' });
    setCachedApkBytes(0);
    showSnackbar('Beispiel-Zuhause & Checklisten wiederhergestellt');
    appendLog('reset', 'Demo-Daten zurückgesetzt (Mein Zuhause + Bei Freundin)');
  }, [appendLog, clearDownloadTimer, showSnackbar]);

  return {
    homes,
    activeHome,
    items,
    allItems,
    i18n,
    settings,
    simulatedCurrentSsid,
    permissions,
    setPermissions,
    showTutorial,
    activePermissionPromptMode,
    pendingUnknownNfcTag,
    pendingTagRewrite,
    pendingBackupImport,
    nfcWriteState,
    nfcInspectState,
    snackbarMessage,
    activityLog,
    webNfcSupported,
    webNfcActive,
    installedAppVersion,
    updateState,
    cachedApkBytes,
    selectHome,
    addHome,
    renameHome,
    deleteHome,
    addWifiSsidToHome,
    removeWifiSsidFromHome,
    toggleItem,
    addItem,
    renameItem,
    deleteItem,
    unlinkNfcTag,
    startNfcWrite,
    createItemAndStartNfcWrite,
    cancelNfcWrite,
    toggleNfcInspectMode,
    stopNfcInspectMode,
    clearNfcInspectResult,
    inspectTagDetails,
    manualResetAll,
    handleNfcScan,
    dismissPendingTagRewrite,
    selectHomeForUnknownTag,
    backToHomeSelectForUnknownTag,
    equipExistingItemWithUnknownTag,
    createNewItemWithUnknownTag,
    confirmDirectNewNfcItemName,
    dismissUnknownNfcTagDialog,
    toggleHomeWifiReset,
    setMinAwayMinutes,
    updateDailyTimeReset,
    setThemeMode,
    setLanguageCode,
    toggleAutoUpdateCheck,
    checkForUpdatesManual,
    simulateUpdateAvailable,
    simulateUpdateUpToDate,
    simulateUpdateOfflineError,
    startApkDownload,
    cancelApkDownload,
    launchApkInstall,
    dismissUpdateBanner,
    switchSimulatedNetwork,
    triggerWorkManagerCheck,
    simulateShortTrashTrip,
    simulateFullTripReturn,
    simulateDailyResetReached,
    notifyWidgetOpenedApp,
    startWebNfcListener,
    saveBackupFile,
    shareBackup,
    selectBackupFileText,
    dismissPendingBackupImport,
    confirmBackupImport,
    openTutorial,
    completeTutorial,
    openPermissionsDialog,
    dismissPermissionPrompt,
    simulateFirstAppLaunch,
    simulateNextAppLaunch,
    resetDemoData,
  };
}
