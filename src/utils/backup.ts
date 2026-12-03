import {
  AppSettingsState,
  AppThemeMode,
  CheckItem,
  HomeProfile,
  PendingBackupImport,
} from '../types/leavingCheck';
import { AppTranslator, LANGUAGE_SYSTEM } from './i18n';

export const BACKUP_FORMAT_ID = 'leavingcheck-backup';
export const BACKUP_SCHEMA_VERSION = 1;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
const LEGACY_SHARED_DEFAULT_KEY = 'home0001';

function createRandomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `lc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isLegacySharedKey(key: unknown): boolean {
  const clean = typeof key === 'string' ? key.trim().toLowerCase() : '';
  return clean.length < 4 || clean === LEGACY_SHARED_DEFAULT_KEY;
}

function createUniqueShareKey(): string {
  for (let i = 0; i < 6; i += 1) {
    const candidate = createRandomId().replace(/-/g, '').slice(0, 8).toLowerCase();
    if (!isLegacySharedKey(candidate)) return candidate;
  }
  return `h${Date.now().toString(36).slice(-7)}`;
}

function sanitizeSsid(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().replace(/^"+|"+$/g, '');
  if (!clean || clean.toLowerCase() === '<unknown ssid>') return null;
  return clean;
}

function parseThemeMode(raw: unknown): AppThemeMode {
  if (typeof raw !== 'string') return 'system';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'light') return 'light';
  if (normalized === 'dark') return 'dark';
  return 'system';
}

function isValidTimeFormat(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const parts = raw.split(':');
  if (parts.length !== 2) return false;
  const hour = Number.parseInt(parts[0], 10);
  const minute = Number.parseInt(parts[1], 10);
  return (
    Number.isInteger(hour) &&
    Number.isInteger(minute) &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59
  );
}

export function getDefaultBackupFilename(nowMillis = Date.now()): string {
  const date = new Date(nowMillis);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `leavingcheck-backup-${yyyy}-${mm}-${dd}.json`;
}

export function buildLeavingCheckBackupJson(
  homes: HomeProfile[],
  allItems: CheckItem[],
  settings: AppSettingsState,
  appVersion: string
): string {
  const cleanHomes = homes.map((home) => ({
    id: home.id,
    shareKey: isLegacySharedKey(home.shareKey) ? createUniqueShareKey() : home.shareKey,
    name: home.name,
    previousNames: home.previousNames ?? [],
    wifiSsids: home.wifiSsids,
    wasAwayFromWifi: false,
    leftWifiTimestamp: null,
    lastAutoResetTimestamp: null,
  }));

  const cleanItems = allItems.map((item) => ({
    id: item.id,
    homeId: item.homeId,
    title: item.title,
    previousTitles: item.previousTitles ?? [],
    nfcTagUid: item.nfcTagUid,
    needsTagRewrite: Boolean(item.needsTagRewrite && item.nfcTagUid),
    tagWifiOmittedForSpace: Boolean(item.tagWifiOmittedForSpace && item.nfcTagUid),
    tagDetails: item.nfcTagUid ? (item.tagDetails ?? null) : null,
    isChecked: Boolean(item.isChecked),
    lastCheckedTimestamp: item.lastCheckedTimestamp ?? null,
  }));

  const payload = {
    format: BACKUP_FORMAT_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: Date.now(),
    appVersion,
    homes: cleanHomes,
    items: cleanItems,
    settings: {
      activeHomeId: settings.activeHomeId,
      homeWifiResetEnabled: settings.homeWifiResetEnabled,
      minAwayMinutesForReset: settings.minAwayMinutesForReset,
      dailyTimeResetEnabled: settings.dailyTimeResetEnabled,
      dailyResetTime: settings.dailyResetTime,
      themeMode: settings.themeMode.toUpperCase(),
      languageCode: settings.languageCode,
      autoUpdateCheckEnabled: settings.autoUpdateCheckEnabled,
    },
  };

  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateBackupJson(
  rawText: string,
  i18n: AppTranslator
): { ok: true; backup: PendingBackupImport } | { ok: false; error: string } {
  const byteSize = new TextEncoder().encode(rawText).length;
  if (byteSize > MAX_BACKUP_BYTES) {
    return { ok: false, error: i18n.t('backup.err_too_large') };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: i18n.t('backup.err_invalid_format') };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: i18n.t('backup.err_invalid_format') };
  }

  const record = parsed as Record<string, unknown>;
  if (record.format !== BACKUP_FORMAT_ID) {
    return { ok: false, error: i18n.t('backup.err_invalid_format') };
  }

  const schemaVersion = typeof record.schemaVersion === 'number' ? record.schemaVersion : -1;
  if (schemaVersion > BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: i18n.t('backup.err_unsupported_version', { version: schemaVersion }),
    };
  }
  if (schemaVersion < 1) {
    return { ok: false, error: i18n.t('backup.err_invalid_format') };
  }

  const rawHomes = Array.isArray(record.homes) ? record.homes : [];
  const seenHomeIds = new Set<string>();
  const homeIdRemap = new Map<string, string>();
  const sanitizedHomes: HomeProfile[] = [];

  for (const rawHome of rawHomes) {
    if (!rawHome || typeof rawHome !== 'object') continue;
    const h = rawHome as Record<string, unknown>;
    const cleanName = typeof h.name === 'string' ? h.name.trim() : '';
    if (!cleanName) continue;

    const rawId = typeof h.id === 'string' && h.id.trim() ? h.id.trim() : createRandomId();
    const resolvedId = seenHomeIds.has(rawId) ? createRandomId() : rawId;
    seenHomeIds.add(resolvedId);
    if (typeof h.id === 'string' && h.id.trim()) {
      homeIdRemap.set(h.id.trim(), resolvedId);
    }

    const cleanShareKey = isLegacySharedKey(h.shareKey)
      ? createUniqueShareKey()
      : String(h.shareKey).trim().toLowerCase();

    const cleanWifis: string[] = [];
    const seenWifiLower = new Set<string>();
    const rawWifis = Array.isArray(h.wifiSsids) ? h.wifiSsids : [];
    for (const rawSsid of rawWifis) {
      const cleaned = sanitizeSsid(rawSsid);
      if (cleaned && !seenWifiLower.has(cleaned.toLowerCase())) {
        seenWifiLower.add(cleaned.toLowerCase());
        cleanWifis.push(cleaned);
      }
    }

    const rawPrevNames = Array.isArray(h.previousNames) ? h.previousNames : [];
    const cleanPrevNames = Array.from(
      new Set(
        rawPrevNames
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim())
          .filter((v) => v.length > 0 && v !== cleanName)
      )
    ).slice(0, 6);

    sanitizedHomes.push({
      id: resolvedId,
      shareKey: cleanShareKey,
      name: cleanName,
      previousNames: cleanPrevNames,
      wifiSsids: cleanWifis,
      wasAwayFromWifi: false,
      leftWifiTimestamp: null,
      lastAutoResetTimestamp: null,
    });
  }

  if (sanitizedHomes.length === 0) {
    return { ok: false, error: i18n.t('backup.err_empty_homes') };
  }

  const fallbackHomeId = sanitizedHomes[0].id;
  const validHomeIds = new Set(sanitizedHomes.map((h) => h.id));
  const rawItems = Array.isArray(record.items) ? record.items : [];
  const seenItemIds = new Set<string>();
  const sanitizedItems: CheckItem[] = [];

  for (const rawItem of rawItems) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;
    const cleanTitle = typeof item.title === 'string' ? item.title.trim() : '';
    if (!cleanTitle) continue;

    const rawHomeId = typeof item.homeId === 'string' ? item.homeId.trim() : '';
    const mappedHomeId =
      (homeIdRemap.get(rawHomeId) && validHomeIds.has(homeIdRemap.get(rawHomeId)!)
        ? homeIdRemap.get(rawHomeId)!
        : validHomeIds.has(rawHomeId)
          ? rawHomeId
          : fallbackHomeId);

    const rawItemId = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : createRandomId();
    const resolvedItemId = seenItemIds.has(rawItemId) ? createRandomId() : rawItemId;
    seenItemIds.add(resolvedItemId);

    const cleanUid =
      typeof item.nfcTagUid === 'string' && item.nfcTagUid.trim()
        ? item.nfcTagUid.trim().toUpperCase()
        : null;

    const rawPrevTitles = Array.isArray(item.previousTitles) ? item.previousTitles : [];
    const cleanPrevTitles = Array.from(
      new Set(
        rawPrevTitles
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim())
          .filter((v) => v.length > 0 && v !== cleanTitle)
      )
    ).slice(0, 6);

    const parentHome = sanitizedHomes.find((h) => h.id === mappedHomeId) ?? sanitizedHomes[0];

    sanitizedItems.push({
      id: resolvedItemId,
      homeId: mappedHomeId,
      title: cleanTitle,
      previousTitles: cleanPrevTitles,
      nfcTagUid: cleanUid,
      nfcTagProgrammed: Boolean(cleanUid),
      tagVersion: cleanUid ? 3 : undefined,
      needsTagRewrite: Boolean(item.needsTagRewrite && cleanUid),
      writtenHomeName: cleanUid ? parentHome.name : null,
      writtenItemTitle: cleanUid ? cleanTitle : null,
      writtenWifiSsid: cleanUid ? parentHome.wifiSsids[0] ?? null : null,
      tagWifiOmittedForSpace: Boolean(item.tagWifiOmittedForSpace && cleanUid),
      tagDetails:
        cleanUid && item.tagDetails && typeof item.tagDetails === 'object'
          ? (item.tagDetails as CheckItem['tagDetails'])
          : null,
      isChecked: Boolean(item.isChecked),
      lastCheckedTimestamp:
        typeof item.lastCheckedTimestamp === 'number' && Number.isFinite(item.lastCheckedTimestamp)
          ? item.lastCheckedTimestamp
          : null,
    });
  }

  const rawSettings =
    record.settings && typeof record.settings === 'object'
      ? (record.settings as Record<string, unknown>)
      : {};
  const rawActiveId = typeof rawSettings.activeHomeId === 'string' ? rawSettings.activeHomeId.trim() : '';
  const resolvedActiveHomeId =
    (homeIdRemap.get(rawActiveId) && validHomeIds.has(homeIdRemap.get(rawActiveId)!)
      ? homeIdRemap.get(rawActiveId)!
      : validHomeIds.has(rawActiveId)
        ? rawActiveId
        : fallbackHomeId);

  const exportedAt =
    typeof record.exportedAt === 'number' && Number.isFinite(record.exportedAt)
      ? record.exportedAt
      : Date.now();
  const appVersion =
    typeof record.appVersion === 'string' && record.appVersion.trim()
      ? record.appVersion.trim()
      : '1.0';

  const backup: PendingBackupImport = {
    format: BACKUP_FORMAT_ID,
    schemaVersion,
    exportedAt,
    appVersion,
    homes: sanitizedHomes,
    items: sanitizedItems,
    settings: {
      activeHomeId: resolvedActiveHomeId,
      homeWifiResetEnabled:
        typeof rawSettings.homeWifiResetEnabled === 'boolean'
          ? rawSettings.homeWifiResetEnabled
          : true,
      minAwayMinutesForReset:
        typeof rawSettings.minAwayMinutesForReset === 'number' &&
        Number.isFinite(rawSettings.minAwayMinutesForReset)
          ? Math.max(0, Math.round(rawSettings.minAwayMinutesForReset))
          : 10,
      dailyTimeResetEnabled:
        typeof rawSettings.dailyTimeResetEnabled === 'boolean'
          ? rawSettings.dailyTimeResetEnabled
          : false,
      dailyResetTime: isValidTimeFormat(rawSettings.dailyResetTime)
        ? rawSettings.dailyResetTime
        : '04:00',
      themeMode: parseThemeMode(rawSettings.themeMode),
      languageCode:
        typeof rawSettings.languageCode === 'string' && rawSettings.languageCode.trim()
          ? rawSettings.languageCode.trim().toLowerCase()
          : LANGUAGE_SYSTEM,
      autoUpdateCheckEnabled:
        typeof rawSettings.autoUpdateCheckEnabled === 'boolean'
          ? rawSettings.autoUpdateCheckEnabled
          : true,
    },
    summary: {
      exportedAt,
      appVersion,
      homeCount: sanitizedHomes.length,
      itemCount: sanitizedItems.length,
      nfcTagCount: sanitizedItems.filter((item) => Boolean(item.nfcTagUid)).length,
      wifiCount: sanitizedHomes.reduce((acc, h) => acc + h.wifiSsids.length, 0),
    },
  };

  return { ok: true, backup };
}

export function downloadBackupFile(jsonText: string, filename: string): void {
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareBackupFile(
  jsonText: string,
  filename: string,
  title: string
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    const file = new File([jsonText], filename, { type: 'application/json' });
    const canShareFiles =
      typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] });

    if (canShareFiles) {
      try {
        await navigator.share({
          title,
          files: [file],
        });
        return 'shared';
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return 'cancelled';
        }
        // Fall through to clean file download if Web Share API is blocked in iframe/desktop
      }
    }
  }

  downloadBackupFile(jsonText, filename);
  return 'downloaded';
}
