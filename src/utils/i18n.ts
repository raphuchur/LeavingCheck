export const LANGUAGE_SYSTEM = 'system';
export const FALLBACK_LANGUAGE_CODE = 'en';

interface LocaleMeta {
  code: string;
  nativeName: string;
  englishName?: string;
  dateLocale?: string;
}

interface LocaleFileData {
  _meta: LocaleMeta;
  strings: Record<string, string>;
}

export interface LanguageOption {
  code: string;
  nativeName: string;
  englishName: string;
  dateLocale: string;
}

export interface AppTranslator {
  languageCode: string;
  dateLocale: string;
  availableLanguages: LanguageOption[];
  systemLanguageName: string;
  t: (key: string, params?: Record<string, string | number>) => string;
  formatLastChecked: (timestamp: number | null, now?: number) => string;
  formatWidgetTimestamp: (timestamp: number | null, now?: number) => string;
  formatUpdateCheckTime: (timestamp: number) => string;
  formatBytesMb: (bytes: number) => string;
}

const rawLocaleModules = import.meta.glob<{ default?: LocaleFileData } & Partial<LocaleFileData>>(
  '../../locales/*.json',
  { eager: true }
);

const packsByCode = new Map<string, LocaleFileData>();

for (const mod of Object.values(rawLocaleModules)) {
  const data = (mod?.default ?? mod) as Partial<LocaleFileData> | undefined;
  const code = data?._meta?.code?.trim().toLowerCase();
  if (code && data?._meta?.nativeName && data.strings) {
    packsByCode.set(code, {
      _meta: {
        code,
        nativeName: data._meta.nativeName,
        englishName: data._meta.englishName ?? data._meta.nativeName,
        dateLocale: data._meta.dateLocale ?? code,
      },
      strings: data.strings,
    });
  }
}

export const AVAILABLE_LANGUAGES: LanguageOption[] = Array.from(packsByCode.values())
  .map((pack) => ({
    code: pack._meta.code,
    nativeName: pack._meta.nativeName,
    englishName: pack._meta.englishName ?? pack._meta.nativeName,
    dateLocale: pack._meta.dateLocale ?? pack._meta.code,
  }))
  .sort((a, b) => {
    if (a.code === FALLBACK_LANGUAGE_CODE) return -1;
    if (b.code === FALLBACK_LANGUAGE_CODE) return 1;
    return a.nativeName.localeCompare(b.nativeName);
  });

export function resolveSystemLanguageCode(): string {
  if (typeof navigator !== 'undefined') {
    const candidates = [
      ...(Array.isArray(navigator.languages) ? navigator.languages : []),
      navigator.language,
    ].filter((lang): lang is string => Boolean(lang));

    for (const raw of candidates) {
      const normalized = raw.trim().toLowerCase();
      if (packsByCode.has(normalized)) return normalized;
      const base = normalized.split('-')[0];
      if (base && packsByCode.has(base)) return base;
    }
  }
  return FALLBACK_LANGUAGE_CODE;
}

export function resolveLanguageCode(preferredCode?: string | null): string {
  const normalized = preferredCode?.trim().toLowerCase() ?? '';
  if (normalized && normalized !== LANGUAGE_SYSTEM && packsByCode.has(normalized)) {
    return normalized;
  }
  return resolveSystemLanguageCode();
}

export function getSystemLanguageDisplayName(): string {
  const resolved = resolveSystemLanguageCode();
  return packsByCode.get(resolved)?._meta.nativeName ?? 'English';
}

export function createTranslator(preferredCode?: string | null): AppTranslator {
  const resolvedCode = resolveLanguageCode(preferredCode);
  const fallbackPack = packsByCode.get(FALLBACK_LANGUAGE_CODE);
  const activePack = packsByCode.get(resolvedCode) ?? fallbackPack;
  const dateLocale = activePack?._meta.dateLocale ?? 'en-US';
  const isGerman = resolvedCode === 'de' || dateLocale.toLowerCase().startsWith('de');

  const t = (key: string, params?: Record<string, string | number>): string => {
    let text = activePack?.strings[key] ?? fallbackPack?.strings[key] ?? key;
    if (params) {
      for (const [placeholder, value] of Object.entries(params)) {
        text = text.split(`{${placeholder}}`).join(String(value));
      }
    }
    return text;
  };

  const formatShortDateOrToday = (
    timestamp: number,
    now: number,
    includeYear: boolean
  ): string => {
    const date = new Date(timestamp);
    const current = new Date(now);
    const timeStr = date.toLocaleTimeString(dateLocale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const isSameDay =
      date.getFullYear() === current.getFullYear() &&
      date.getMonth() === current.getMonth() &&
      date.getDate() === current.getDate();
    if (isSameDay) {
      return t('time.today', { time: timeStr });
    }

    const yesterday = new Date(current);
    yesterday.setDate(current.getDate() - 1);
    const isYesterday =
      date.getFullYear() === yesterday.getFullYear() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getDate() === yesterday.getDate();
    if (isYesterday) {
      return t('time.yesterday', { time: timeStr });
    }

    const dateStr = isGerman
      ? includeYear
        ? date.toLocaleDateString('de-DE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          })
        : date.toLocaleDateString('de-DE', {
            day: '2-digit',
            month: '2-digit',
          })
      : date.toLocaleDateString(
          dateLocale,
          includeYear
            ? { month: 'short', day: 'numeric', year: 'numeric' }
            : { month: 'short', day: 'numeric' }
        );

    return t('time.date_time', { date: dateStr, time: timeStr });
  };

  const formatLastChecked = (timestamp: number | null, now: number = Date.now()): string => {
    if (timestamp === null) return t('time.never');
    const diffMin = Math.floor(Math.max(0, now - timestamp) / 60_000);
    if (diffMin < 1) return t('time.just_now');
    if (diffMin < 60) return t('time.minutes_ago', { minutes: diffMin });
    return formatShortDateOrToday(timestamp, now, true);
  };

  const formatWidgetTimestamp = (timestamp: number | null, now: number = Date.now()): string => {
    if (timestamp === null) return t('time.never');
    return formatShortDateOrToday(timestamp, now, false);
  };

  const formatUpdateCheckTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    const timeStr = date.toLocaleTimeString(dateLocale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const displayTime = isGerman ? `${timeStr} Uhr` : timeStr;
    return t('settings.updates_last_checked', { time: displayTime });
  };

  const formatBytesMb = (bytes: number): string => {
    if (bytes <= 0) return '0 MB';
    const mb = (bytes / (1024 * 1024)).toFixed(1);
    return `${isGerman ? mb.replace('.', ',') : mb} MB`;
  };

  return {
    languageCode: resolvedCode,
    dateLocale,
    availableLanguages: AVAILABLE_LANGUAGES,
    systemLanguageName: getSystemLanguageDisplayName(),
    t,
    formatLastChecked,
    formatWidgetTimestamp,
    formatUpdateCheckTime,
    formatBytesMb,
  };
}
