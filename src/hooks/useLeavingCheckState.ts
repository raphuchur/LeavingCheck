import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityLogEntry,
  AppSettingsState,
  AppThemeMode,
  CheckItem,
  HomeProfile,
  NfcWriteState,
  SharedNfcTagPayload,
  WifiPermissionState,
} from '../types/leavingCheck';

const STORAGE_KEY_HOMES = 'leavingcheck_homes_v1';
const STORAGE_KEY_ITEMS = 'leavingcheck_items_v2';
const STORAGE_KEY_SETTINGS = 'leavingcheck_settings_v4';

const MY_HOME_ID = 'home-mine';
const PARTNER_HOME_ID = 'home-partner';

const DEFAULT_HOMES: HomeProfile[] = [
  {
    id: MY_HOME_ID,
    shareKey: 'home0001',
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
    isChecked: false,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 145,
  },
  {
    id: 'starter-fenster',
    homeId: MY_HOME_ID,
    title: 'Fenster geschlossen',
    nfcTagUid: '04:B9:71:02:4E:12:80',
    nfcTagProgrammed: true,
    isChecked: true,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 12,
  },
  {
    id: 'starter-tuer',
    homeId: MY_HOME_ID,
    title: 'Wohnungstür abgeschlossen',
    nfcTagUid: '04:C4:11:88:3A:9F:80',
    isChecked: false,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 60 * 22,
  },
  {
    id: 'starter-schluessel',
    homeId: MY_HOME_ID,
    title: 'Schlüssel & Geldbörse',
    nfcTagUid: null,
    isChecked: false,
    lastCheckedTimestamp: null,
  },
  {
    id: 'partner-herd',
    homeId: PARTNER_HOME_ID,
    title: 'Herd & Kaffeemaschine aus',
    nfcTagUid: '04:D8:22:41:7A:10:80',
    nfcTagProgrammed: true,
    isChecked: true,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 90,
  },
  {
    id: 'partner-balkon',
    homeId: PARTNER_HOME_ID,
    title: 'Balkontür zu',
    nfcTagUid: '04:E5:90:31:5B:44:80',
    nfcTagProgrammed: true,
    isChecked: false,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 95,
  },
  {
    id: 'partner-schluessel',
    homeId: PARTNER_HOME_ID,
    title: 'Schlüssel & Ladekabel',
    nfcTagUid: null,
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
};

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `lc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createShareKey(): string {
  return createId().replace(/-/g, '').slice(0, 8).toLowerCase();
}

function loadInitialHomes(): HomeProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HOMES);
    if (!raw) return DEFAULT_HOMES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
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

function getNextAutoNfcIndex(items: CheckItem[]): number {
  const prefix = 'NFC-Check #';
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

function estimateNdefV2ByteCount(
  itemId: string,
  homeShareKey: string,
  homeName: string,
  itemTitle: string
): number {
  const payload = `2|${itemId.replace(/-/g, '').slice(0, 8)}|${homeShareKey.slice(0, 8)}|${homeName}|${itemTitle}`;
  const payloadBytes = new TextEncoder().encode(payload).length;
  // 77 Bytes fixed NDEF overhead (MIME header + type + AAR header + package name)
  return Math.min(137, 77 + payloadBytes);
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
  });
  const [pendingNewNfcItem, setPendingNewNfcItem] = useState<CheckItem | null>(null);
  const [nfcWriteState, setNfcWriteState] = useState<NfcWriteState>({ status: 'idle' });
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [webNfcSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'NDEFReader' in window
  );
  const [webNfcActive, setWebNfcActive] = useState<boolean>(false);

  const snackbarTimerRef = useRef<number | null>(null);
  const homesRef = useRef<HomeProfile[]>(homes);
  const itemsRef = useRef<CheckItem[]>(allItems);
  const settingsRef = useRef<AppSettingsState>(settings);
  const nfcWriteStateRef = useRef<NfcWriteState>(nfcWriteState);

  homesRef.current = homes;
  itemsRef.current = allItems;
  settingsRef.current = settings;
  nfcWriteStateRef.current = nfcWriteState;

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
        const starter: CheckItem[] = [
          'Herd aus',
          'Fenster geschlossen',
          'Wohnungstür abgeschlossen',
          'Schlüssel & Geldbörse',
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
      showSnackbar(`Zuhause „${cleanName}“ angelegt`);
      appendLog(
        'wifi',
        cleanSsid
          ? `Neues Zuhause „${cleanName}“ mit WLAN „${cleanSsid}“ angelegt`
          : `Neues Zuhause „${cleanName}“ angelegt`
      );
    },
    [appendLog, showSnackbar]
  );

  const deleteHome = useCallback(
    (homeId: string) => {
      const currentHomes = homesRef.current;
      if (currentHomes.length <= 1) {
        showSnackbar('Mindestens ein Zuhause muss bestehen bleiben');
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
      setNfcWriteState({ status: 'idle' });
      showSnackbar(`Zuhause „${target.name}“ entfernt`);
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
      showSnackbar(`WLAN „${cleanSsid}“ für „${targetHome.name}“ gespeichert`);
      appendLog('wifi', `Heim-WLAN „${cleanSsid}“ zu „${targetHome.name}“ hinzugefügt`);
    },
    [appendLog, showSnackbar]
  );

  const removeWifiSsidFromHome = useCallback(
    (homeId: string, ssid: string) => {
      const targetHome = homesRef.current.find((h) => h.id === homeId);
      if (!targetHome) return;
      setHomes((prev) =>
        prev.map((home) => {
          if (home.id !== homeId) return home;
          const remaining = home.wifiSsids.filter((s) => s.toLowerCase() !== ssid.toLowerCase());
          return {
            ...home,
            wifiSsids: remaining,
            wasAwayFromWifi: remaining.length === 0 ? false : home.wasAwayFromWifi,
            leftWifiTimestamp: remaining.length === 0 ? null : home.leftWifiTimestamp,
          };
        })
      );
      showSnackbar(`WLAN „${ssid}“ entfernt`);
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
      setAllItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, title: trimmed } : item))
      );
      appendLog('check', `Punkt in „${trimmed}“ umbenannt`);
    },
    [appendLog]
  );

  const deleteItem = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((item) => item.id === id);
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
      setAllItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, nfcTagUid: null, nfcTagProgrammed: false } : item
        )
      );
      showSnackbar('NFC-Verknüpfung entfernt');
      if (target) {
        appendLog('nfc', `NFC-Sticker von „${target.title}“ gelöst`);
      }
    },
    [appendLog, showSnackbar]
  );

  const startNfcWrite = useCallback((item: CheckItem) => {
    const homeName =
      homesRef.current.find((h) => h.id === item.homeId)?.name ?? homesRef.current[0].name;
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
        isChecked: false,
        lastCheckedTimestamp: null,
      };
      setAllItems((prev) => [...prev, created]);
      setNfcWriteState({
        status: 'ready',
        itemId: created.id,
        itemTitle: created.title,
        homeName: home.name,
      });
      appendLog(
        'check',
        `Punkt „${trimmed}“ (${home.name}) angelegt & für NFC-v2-Schreiben ausgewählt`
      );
    },
    [appendLog]
  );

  const cancelNfcWrite = useCallback(() => {
    setNfcWriteState({ status: 'idle' });
  }, []);

  const manualResetAll = useCallback(() => {
    const activeId = settingsRef.current.activeHomeId;
    const home = homesRef.current.find((h) => h.id === activeId) ?? homesRef.current[0];
    setAllItems((prev) =>
      prev.map((item) => (item.homeId === home.id ? { ...item, isChecked: false } : item))
    );
    showSnackbar(`Checkliste „${home.name}“ zurückgesetzt`);
    appendLog('reset', `Manueller Reset für „${home.name}“ (Zeitstempel erhalten)`);
  }, [appendLog, showSnackbar]);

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
        const byteCount = estimateNdefV2ByteCount(
          writeState.itemId,
          targetHome.shareKey,
          targetHome.name,
          writeState.itemTitle
        );

        setAllItems((prev) =>
          prev.map((item) => {
            if (item.id === writeState.itemId) {
              return { ...item, nfcTagUid: normalizedUid, nfcTagProgrammed: true };
            }
            if (item.nfcTagUid?.toUpperCase() === normalizedUid) {
              return { ...item, nfcTagUid: null, nfcTagProgrammed: false };
            }
            return item;
          })
        );
        setNfcWriteState({
          status: 'success',
          itemTitle: writeState.itemTitle,
          homeName: targetHome.name,
          tagUidHex: normalizedUid,
          byteCount,
        });
        showSnackbar(
          `✓ NFC-Sticker für „${writeState.itemTitle}“ (${targetHome.name}) beschrieben (${byteCount} Bytes)`
        );
        appendLog(
          'nfc',
          `Tag (${normalizedUid}) im Offline-v2-Format (${byteCount} Bytes) + AAR für „${writeState.itemTitle}“ (${targetHome.name}) beschrieben`
        );
        return;
      }

      const now = Date.now();
      const currentHomes = homesRef.current;
      const currentItems = itemsRef.current;
      const currentActiveId = settingsRef.current.activeHomeId;
      const payload = options?.sharedPayload;

      triggerHapticFeedback();

      // 1. Offline-v2 Partner-Tag auflösen
      if (payload) {
        let updatedHomes = currentHomes;
        let createdHome = false;
        let targetHome =
          currentHomes.find(
            (h) => h.shareKey.toLowerCase() === payload.homeShareKey.toLowerCase()
          ) ??
          currentHomes.find((h) => h.name.toLowerCase() === payload.homeName.toLowerCase());

        if (!targetHome) {
          targetHome = {
            id: createId(),
            shareKey: payload.homeShareKey,
            name: payload.homeName,
            wifiSsids: [],
            wasAwayFromWifi: false,
            leftWifiTimestamp: null,
            lastAutoResetTimestamp: null,
          };
          updatedHomes = [...currentHomes, targetHome];
          createdHome = true;
          setHomes(updatedHomes);
        }

        const existingInHome =
          currentItems.find(
            (item) =>
              item.homeId === targetHome!.id &&
              (item.nfcTagUid?.toUpperCase() === normalizedUid ||
                item.title.toLowerCase() === payload.itemTitle.toLowerCase())
          ) ?? null;

        setSettings((prev) => ({ ...prev, activeHomeId: targetHome!.id }));

        if (existingInHome) {
          setAllItems((prev) =>
            prev.map((item) =>
              item.id === existingInHome.id
                ? {
                    ...item,
                    isChecked: true,
                    lastCheckedTimestamp: now,
                    nfcTagUid: normalizedUid,
                    nfcTagProgrammed: true,
                  }
                : item.nfcTagUid?.toUpperCase() === normalizedUid
                  ? { ...item, nfcTagUid: null, nfcTagProgrammed: false }
                  : item
            )
          );
          showSnackbar(
            `App per AAR gestartet · ✓ ${existingInHome.title} (${targetHome.name}) per NFC bestätigt`
          );
          appendLog(
            'nfc',
            `Offline-v2-Tag (${normalizedUid}) → Zuhause „${targetHome.name}“ aktiviert & „${existingInHome.title}“ abgehakt`
          );
        } else {
          const created: CheckItem = {
            id: createId(),
            homeId: targetHome.id,
            title: payload.itemTitle,
            nfcTagUid: normalizedUid,
            nfcTagProgrammed: true,
            isChecked: true,
            lastCheckedTimestamp: now,
          };
          setAllItems((prev) => [...prev, created]);
          showSnackbar(
            createdHome
              ? `✓ Neues Zuhause „${targetHome.name}“ & „${created.title}“ offline übernommen`
              : `✓ „${created.title}“ (${targetHome.name}) vom Partner-Tag übernommen & abgehakt`
          );
          appendLog(
            'nfc',
            `Partner-Tag (${normalizedUid}) offline dekodiert → ${
              createdHome ? `Zuhause „${targetHome.name}“ + ` : ''
            }„${created.title}“ angelegt & bestätigt (ohne Umbenennen-Dialog)`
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
              ? { ...item, isChecked: true, lastCheckedTimestamp: now }
              : item
          )
        );
        const prefix = options?.fromClosedApp ? 'App per AAR gestartet · ' : '';
        const homeTag = currentHomes.length > 1 ? ` (${targetHome.name})` : '';
        showSnackbar(`${prefix}✓ ${existing.title}${homeTag} per NFC bestätigt`);
        appendLog(
          'nfc',
          options?.fromClosedApp
            ? `Hintergrund-Start per AAR (${normalizedUid}) → „${targetHome.name}“ geöffnet & „${existing.title}“ abgehakt`
            : `Bekannter Sticker (${normalizedUid}) → „${existing.title}“ (${targetHome.name}) bestätigt`
        );
      } else {
        const activeHomeObj =
          currentHomes.find((h) => h.id === currentActiveId) ?? currentHomes[0];
        const autoIndex = getNextAutoNfcIndex(
          currentItems.filter((item) => item.homeId === activeHomeObj.id)
        );
        const created: CheckItem = {
          id: createId(),
          homeId: activeHomeObj.id,
          title: `NFC-Check #${autoIndex}`,
          nfcTagUid: normalizedUid,
          isChecked: true,
          lastCheckedTimestamp: now,
        };
        setAllItems((prev) => [...prev, created]);
        setPendingNewNfcItem(created);
        appendLog(
          'nfc',
          `Neuer Sticker (${normalizedUid}) → in „${activeHomeObj.name}“ als „${created.title}“ angelegt`
        );
      }
    },
    [appendLog, showSnackbar]
  );

  const confirmNewNfcItemName = useCallback(
    (title: string) => {
      if (!pendingNewNfcItem) return;
      const trimmed = title.trim();
      const targetId = pendingNewNfcItem.id;
      const fallbackTitle = pendingNewNfcItem.title;
      setPendingNewNfcItem(null);

      if (trimmed) {
        setAllItems((prev) =>
          prev.map((item) => (item.id === targetId ? { ...item, title: trimmed } : item))
        );
        showSnackbar(`✓ ${trimmed} per NFC angelegt & bestätigt`);
        appendLog('nfc', `Neuer NFC-Check benannt: „${trimmed}“`);
      } else {
        showSnackbar(`✓ ${fallbackTitle} per NFC angelegt`);
      }
    },
    [appendLog, pendingNewNfcItem, showSnackbar]
  );

  const dismissNewNfcItemDialog = useCallback(() => {
    if (!pendingNewNfcItem) return;
    const fallbackTitle = pendingNewNfcItem.title;
    setPendingNewNfcItem(null);
    showSnackbar(`✓ ${fallbackTitle} automatisch gespeichert`);
    appendLog('nfc', `Dialog abgebrochen → „${fallbackTitle}“ beibehalten`);
  }, [appendLog, pendingNewNfcItem, showSnackbar]);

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
        showSnackbar(
          `Täglicher Uhrzeit-Reset (${currentSettings.dailyResetTime} Uhr) – alle Zuhause zurückgesetzt`
        );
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
        showSnackbar(`Willkommen zurück in „${resetHomeName}“ – Checkliste zurückgesetzt`);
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
        showSnackbar(`Per WLAN gewechselt zu „${switchedHomeName}“`);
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
      showSnackbar('Hintergrund-Standort fehlt: WorkManager kann SSID im Hintergrund nicht lesen');
      appendLog(
        'wifi',
        'WorkManager (15 Min.): ACCESS_BACKGROUND_LOCATION fehlt → SSID blockiert'
      );
      return;
    }
    evaluateAutoResetRules(simulatedCurrentSsid, 'WorkManager (15 Min.)');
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

  const resetDemoData = useCallback(() => {
    setHomes(DEFAULT_HOMES);
    setAllItems(DEFAULT_STARTER_ITEMS);
    setSettings(DEFAULT_SETTINGS);
    setSimulatedCurrentSsid(DEFAULT_HOMES[0].wifiSsids[0]);
    setPendingNewNfcItem(null);
    setNfcWriteState({ status: 'idle' });
    showSnackbar('Beispiel-Zuhause & Checklisten wiederhergestellt');
    appendLog('reset', 'Demo-Daten zurückgesetzt (Mein Zuhause + Bei Freundin)');
  }, [appendLog, showSnackbar]);

  return {
    homes,
    activeHome,
    items,
    allItems,
    settings,
    simulatedCurrentSsid,
    permissions,
    setPermissions,
    pendingNewNfcItem,
    nfcWriteState,
    snackbarMessage,
    activityLog,
    webNfcSupported,
    webNfcActive,
    selectHome,
    addHome,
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
    manualResetAll,
    handleNfcScan,
    confirmNewNfcItemName,
    dismissNewNfcItemDialog,
    toggleHomeWifiReset,
    setMinAwayMinutes,
    updateDailyTimeReset,
    setThemeMode,
    switchSimulatedNetwork,
    triggerWorkManagerCheck,
    simulateShortTrashTrip,
    simulateFullTripReturn,
    simulateDailyResetReached,
    notifyWidgetOpenedApp,
    startWebNfcListener,
    resetDemoData,
  };
}
