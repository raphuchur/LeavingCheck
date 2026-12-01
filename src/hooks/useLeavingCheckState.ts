import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityLogEntry,
  AppSettingsState,
  AppThemeMode,
  CheckItem,
  NfcWriteState,
  WifiPermissionState,
} from '../types/leavingCheck';

const STORAGE_KEY_ITEMS = 'leavingcheck_items_v1';
const STORAGE_KEY_SETTINGS = 'leavingcheck_settings_v3';

const DEFAULT_STARTER_ITEMS: CheckItem[] = [
  {
    id: 'starter-herd',
    title: 'Herd aus',
    nfcTagUid: '04:A2:3F:19:8C:55:80',
    isChecked: false,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 145,
  },
  {
    id: 'starter-fenster',
    title: 'Fenster geschlossen',
    nfcTagUid: '04:B9:71:02:4E:12:80',
    isChecked: true,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 12,
  },
  {
    id: 'starter-tuer',
    title: 'Wohnungstür abgeschlossen',
    nfcTagUid: '04:C4:11:88:3A:9F:80',
    isChecked: false,
    lastCheckedTimestamp: Date.now() - 1000 * 60 * 60 * 22,
  },
  {
    id: 'starter-schluessel',
    title: 'Schlüssel & Geldbörse',
    nfcTagUid: null,
    isChecked: false,
    lastCheckedTimestamp: null,
  },
];

const DEFAULT_SETTINGS: AppSettingsState = {
  homeWifiSsid: 'FRITZ!Box-Zuhause',
  homeWifiResetEnabled: true,
  minAwayMinutesForReset: 10,
  wasAwayFromHomeWifi: false,
  leftHomeWifiTimestamp: null,
  dailyTimeResetEnabled: false,
  dailyResetTime: '04:00',
  lastDailyResetDate: null,
  lastAutoResetTimestamp: null,
  themeMode: 'system',
};

function loadInitialItems(): CheckItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ITEMS);
    if (!raw) return DEFAULT_STARTER_ITEMS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Fallback
  }
  return DEFAULT_STARTER_ITEMS;
}

function loadInitialSettings(): AppSettingsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
      };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_SETTINGS;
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

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `lc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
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

export function useLeavingCheckState() {
  const [items, setItems] = useState<CheckItem[]>(loadInitialItems);
  const [settings, setSettings] = useState<AppSettingsState>(loadInitialSettings);
  const [simulatedCurrentSsid, setSimulatedCurrentSsid] = useState<string | null>(
    () => loadInitialSettings().homeWifiSsid ?? 'FRITZ!Box-Zuhause'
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
  const itemsRef = useRef<CheckItem[]>(items);
  const settingsRef = useRef<AppSettingsState>(settings);
  const nfcWriteStateRef = useRef<NfcWriteState>(nfcWriteState);

  itemsRef.current = items;
  settingsRef.current = settings;
  nfcWriteStateRef.current = nfcWriteState;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items]);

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
    }, 3400);
  }, []);

  const appendLog = useCallback((kind: ActivityLogEntry['kind'], message: string) => {
    setActivityLog((prev) => [
      { id: createId(), timestamp: Date.now(), kind, message },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const toggleItem = useCallback((id: string) => {
    const now = Date.now();
    setItems((prev) =>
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
      const newItem: CheckItem = {
        id: createId(),
        title: trimmed,
        nfcTagUid: null,
        isChecked: false,
        lastCheckedTimestamp: null,
      };
      setItems((prev) => [...prev, newItem]);
      appendLog('check', `Punkt „${trimmed}“ hinzugefügt`);
    },
    [appendLog]
  );

  const renameItem = useCallback(
    (id: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, title: trimmed } : item))
      );
      appendLog('check', `Punkt in „${trimmed}“ umbenannt`);
    },
    [appendLog]
  );

  const deleteItem = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((item) => item.id === id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      if (target) {
        appendLog('check', `Punkt „${target.title}“ gelöscht`);
      }
    },
    [appendLog]
  );

  const unlinkNfcTag = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((item) => item.id === id);
      setItems((prev) =>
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
    setNfcWriteState({ status: 'ready', itemId: item.id, itemTitle: item.title });
  }, []);

  const createItemAndStartNfcWrite = useCallback(
    (title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const created: CheckItem = {
        id: createId(),
        title: trimmed,
        nfcTagUid: null,
        nfcTagProgrammed: false,
        isChecked: false,
        lastCheckedTimestamp: null,
      };
      setItems((prev) => [...prev, created]);
      setNfcWriteState({ status: 'ready', itemId: created.id, itemTitle: created.title });
      appendLog('check', `Punkt „${trimmed}“ angelegt & für NFC-Tag-Schreiben ausgewählt`);
    },
    [appendLog]
  );

  const cancelNfcWrite = useCallback(() => {
    setNfcWriteState({ status: 'idle' });
  }, []);

  const manualResetAll = useCallback(() => {
    setItems((prev) => prev.map((item) => ({ ...item, isChecked: false })));
    showSnackbar('Checkliste manuell zurückgesetzt');
    appendLog('reset', 'Manueller Reset aller Prüfpunkte (Zeitstempel erhalten)');
  }, [appendLog, showSnackbar]);

  const handleNfcScan = useCallback(
    (rawUid: string, options?: { fromClosedApp?: boolean }) => {
      const normalizedUid = rawUid.trim().toUpperCase();
      if (!normalizedUid) return;

      const writeState = nfcWriteStateRef.current;
      if (writeState.status === 'ready' && !options?.fromClosedApp) {
        triggerHapticFeedback();
        setItems((prev) =>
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
          tagUidHex: normalizedUid,
        });
        showSnackbar(`✓ NFC-Sticker für „${writeState.itemTitle}“ beschrieben (NDEF + AAR)`);
        appendLog(
          'nfc',
          `Tag (${normalizedUid}) beschrieben → MIME + AAR com.leavingcheck.app für „${writeState.itemTitle}“`
        );
        return;
      }

      const now = Date.now();
      const currentItems = itemsRef.current;
      const existing = currentItems.find(
        (item) => item.nfcTagUid?.toUpperCase() === normalizedUid
      );

      triggerHapticFeedback();

      if (existing) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === existing.id
              ? { ...item, isChecked: true, lastCheckedTimestamp: now }
              : item
          )
        );
        const prefix = options?.fromClosedApp ? 'App per AAR gestartet · ' : '';
        showSnackbar(`${prefix}✓ ${existing.title} per NFC bestätigt`);
        appendLog(
          'nfc',
          options?.fromClosedApp
            ? `Hintergrund-Start per AAR (${normalizedUid}) → LeavingCheck geöffnet & „${existing.title}“ abgehakt`
            : `Bekannter Sticker (${normalizedUid}) → „${existing.title}“ bestätigt`
        );
      } else {
        const autoIndex = getNextAutoNfcIndex(currentItems);
        const created: CheckItem = {
          id: createId(),
          title: `NFC-Check #${autoIndex}`,
          nfcTagUid: normalizedUid,
          isChecked: true,
          lastCheckedTimestamp: now,
        };
        setItems((prev) => [...prev, created]);
        setPendingNewNfcItem(created);
        appendLog(
          'nfc',
          `Neuer Sticker (${normalizedUid}) → automatisch als „${created.title}“ angelegt`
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
        setItems((prev) =>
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

  const saveHomeWifiSsid = useCallback(
    (ssid: string | null) => {
      const clean = ssid?.trim() || null;
      setSettings((prev) => ({
        ...prev,
        homeWifiSsid: clean,
        wasAwayFromHomeWifi: false,
        leftHomeWifiTimestamp: null,
      }));
      if (clean) {
        showSnackbar(`Heim-WLAN „${clean}“ gespeichert`);
        appendLog('wifi', `Heim-WLAN auf „${clean}“ gesetzt`);
      } else {
        showSnackbar('Heim-WLAN entfernt');
        appendLog('wifi', 'Heim-WLAN-Konfiguration entfernt');
      }
    },
    [appendLog, showSnackbar]
  );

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
      const current = settingsRef.current;
      const nextSettings: AppSettingsState = { ...current };
      let resetReason: string | null = null;

      // 1. Täglicher Uhrzeit-Reset
      if (current.dailyTimeResetEnabled) {
        const todayKey = formatDateKey(nowMillis);
        if (
          current.lastDailyResetDate !== todayKey &&
          hasReachedTimeOfDay(nowMillis, current.dailyResetTime)
        ) {
          nextSettings.lastDailyResetDate = todayKey;
          nextSettings.lastAutoResetTimestamp = nowMillis;
          resetReason = `Täglicher Uhrzeit-Reset (${current.dailyResetTime} Uhr)`;
        }
      }

      // 2. Heim-WLAN-Rückkehr-Reset mit Mindest-Abwesenheitszeit (Karenzzeit)
      const homeSsid = current.homeWifiSsid?.trim();
      if (homeSsid) {
        const effectiveSsid = permissions.fineLocationGranted ? ssidToEvaluate : null;
        const isOnHomeWifi = effectiveSsid !== null && effectiveSsid === homeSsid;

        if (!isOnHomeWifi) {
          nextSettings.wasAwayFromHomeWifi = true;
          if (nextSettings.leftHomeWifiTimestamp === null) {
            nextSettings.leftHomeWifiTimestamp = nowMillis;
          }
          appendLog(
            'wifi',
            `${sourceLabel}: Heim-WLAN verlassen (${effectiveSsid ?? 'Mobilfunk / Kein WLAN'}) → Timer gestartet (kein Reset unterwegs)`
          );
        } else {
          if (current.wasAwayFromHomeWifi && current.homeWifiResetEnabled) {
            const elapsedMinutes =
              current.leftHomeWifiTimestamp !== null
                ? Math.floor(Math.max(0, nowMillis - current.leftHomeWifiTimestamp) / 60_000)
                : Number.MAX_SAFE_INTEGER;

            if (
              current.minAwayMinutesForReset === 0 ||
              elapsedMinutes >= current.minAwayMinutesForReset
            ) {
              nextSettings.lastAutoResetTimestamp = nowMillis;
              resetReason =
                resetReason ??
                `Rückkehr ins Heim-WLAN „${homeSsid}“ (${elapsedMinutes} Min. weg)`;
            } else {
              showSnackbar(
                `Nur ${elapsedMinutes} Min. weg (< ${current.minAwayMinutesForReset} Min. Karenzzeit) – Haken bleiben erhalten`
              );
              appendLog(
                'wifi',
                `${sourceLabel}: Rückkehr nach ${elapsedMinutes} Min. (< ${current.minAwayMinutesForReset} Min. Karenzzeit) → kein Reset`
              );
            }
          } else if (!resetReason) {
            appendLog(
              'wifi',
              `${sourceLabel}: Weiterhin im Heim-WLAN „${homeSsid}“ (wasAway = false) → kein Dauer-Reset`
            );
          }
          nextSettings.wasAwayFromHomeWifi = false;
          nextSettings.leftHomeWifiTimestamp = null;
        }
      }

      setSettings(nextSettings);

      if (resetReason) {
        setItems((prev) => prev.map((item) => ({ ...item, isChecked: false })));
        showSnackbar(`${resetReason} – Checkliste zurückgesetzt`);
        appendLog('reset', `${sourceLabel}: ${resetReason} → alle Haken zurückgesetzt`);
        return true;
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
    const current = settingsRef.current;
    const homeSsid = current.homeWifiSsid?.trim();
    if (!homeSsid) {
      showSnackbar('Bitte zuerst ein Heim-WLAN in den Einstellungen hinterlegen');
      return;
    }
    const now = Date.now();
    const shortAwayMinutes = Math.max(1, Math.min(3, current.minAwayMinutesForReset - 1));
    settingsRef.current = {
      ...current,
      wasAwayFromHomeWifi: true,
      leftHomeWifiTimestamp: now - shortAwayMinutes * 60_000,
    };
    setSimulatedCurrentSsid(homeSsid);
    evaluateAutoResetRules(homeSsid, 'Kurz-Abwesenheit (Müll)', now);
  }, [evaluateAutoResetRules, showSnackbar]);

  const simulateFullTripReturn = useCallback(() => {
    const current = settingsRef.current;
    const homeSsid = current.homeWifiSsid?.trim();
    if (!homeSsid) {
      showSnackbar('Bitte zuerst ein Heim-WLAN in den Einstellungen hinterlegen');
      return;
    }
    if (!current.homeWifiResetEnabled) {
      showSnackbar('Aktiviere zuerst „Reset bei Rückkehr ins Heim-WLAN“ in den Einstellungen');
      return;
    }
    const now = Date.now();
    const awayMinutes = Math.max(current.minAwayMinutesForReset + 5, 15);
    settingsRef.current = {
      ...current,
      wasAwayFromHomeWifi: true,
      leftHomeWifiTimestamp: now - awayMinutes * 60_000,
    };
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
    showSnackbar('LeavingCheck über Homescreen-Widget geöffnet');
    appendLog('check', 'Homescreen-Widget angetippt → App zum Abhaken geöffnet');
  }, [appendLog, showSnackbar]);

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
    setItems(DEFAULT_STARTER_ITEMS);
    setSettings(DEFAULT_SETTINGS);
    setSimulatedCurrentSsid(DEFAULT_SETTINGS.homeWifiSsid);
    setPendingNewNfcItem(null);
    showSnackbar('Beispiel-Checkliste wiederhergestellt');
    appendLog('reset', 'Demo-Daten zurückgesetzt');
  }, [appendLog, showSnackbar]);

  return {
    items,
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
    saveHomeWifiSsid,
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
