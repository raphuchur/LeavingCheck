import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Circle,
  Edit3,
  ExternalLink,
  Link2Off,
  ListChecks,
  LocateFixed,
  MoreVertical,
  Nfc,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettingsState,
  AppThemeMode,
  CheckItem,
  NfcWriteState,
  WifiPermissionState,
} from '../types/leavingCheck';
import { formatLastChecked } from '../utils/timeFormat';

const GITHUB_URL = 'https://github.com/raphuchur/LeavingCheck';
const MIN_AWAY_PRESETS = [0, 5, 10, 15, 30, 60];

interface MobilePreviewPhoneProps {
  items: CheckItem[];
  settings: AppSettingsState;
  simulatedCurrentSsid: string | null;
  permissions: WifiPermissionState;
  onUpdatePermissions: (next: WifiPermissionState) => void;
  pendingNewNfcItem: CheckItem | null;
  nfcWriteState: NfcWriteState;
  snackbarMessage: string | null;
  isHighlighted?: boolean;
  onToggleItem: (id: string) => void;
  onAddItem: (title: string) => void;
  onRenameItem: (id: string, title: string) => void;
  onDeleteItem: (id: string) => void;
  onUnlinkNfcTag: (id: string) => void;
  onStartNfcWrite: (item: CheckItem) => void;
  onCreateItemAndStartNfcWrite: (title: string) => void;
  onCancelNfcWrite: () => void;
  onManualReset: () => void;
  onConfirmNewNfcName: (title: string) => void;
  onDismissNewNfcDialog: () => void;
  onSaveHomeWifiSsid: (ssid: string | null) => void;
  onToggleHomeWifiReset: (enabled: boolean) => void;
  onSelectMinAwayMinutes: (minutes: number) => void;
  onUpdateDailyTimeReset: (enabled: boolean, timeHHmm?: string) => void;
  onSelectThemeMode: (mode: AppThemeMode) => void;
}

export function MobilePreviewPhone({
  items,
  settings,
  simulatedCurrentSsid,
  permissions,
  onUpdatePermissions,
  pendingNewNfcItem,
  nfcWriteState,
  snackbarMessage,
  isHighlighted = false,
  onToggleItem,
  onAddItem,
  onRenameItem,
  onDeleteItem,
  onUnlinkNfcTag,
  onStartNfcWrite,
  onCreateItemAndStartNfcWrite,
  onCancelNfcWrite,
  onManualReset,
  onConfirmNewNfcName,
  onDismissNewNfcDialog,
  onSaveHomeWifiSsid,
  onToggleHomeWifiReset,
  onSelectMinAwayMinutes,
  onUpdateDailyTimeReset,
  onSelectThemeMode,
}: MobilePreviewPhoneProps) {
  const [phoneTab, setPhoneTab] = useState<'checklist' | 'nfc'>('checklist');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addDialogMode, setAddDialogMode] = useState<'checklist' | 'nfc'>('checklist');
  const [newItemTitle, setNewItemTitle] = useState('');
  const [renameTarget, setRenameTarget] = useState<CheckItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [nfcDialogValue, setNfcDialogValue] = useState('');
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [ssidInput, setSsidInput] = useState(settings.homeWifiSsid ?? '');
  const [wifiHint, setWifiHint] = useState<string | null>(null);

  const nfcInputRef = useRef<HTMLInputElement | null>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (pendingNewNfcItem) {
      setNfcDialogValue('');
      window.setTimeout(() => nfcInputRef.current?.focus(), 40);
    }
  }, [pendingNewNfcItem]);

  useEffect(() => {
    if (showAddDialog) {
      setNewItemTitle('');
      window.setTimeout(() => addInputRef.current?.focus(), 40);
    }
  }, [showAddDialog]);

  useEffect(() => {
    if (renameTarget) {
      setRenameValue(renameTarget.title);
      window.setTimeout(() => renameInputRef.current?.focus(), 40);
    }
  }, [renameTarget]);

  useEffect(() => {
    if (showSettingsSheet) {
      setSsidInput(settings.homeWifiSsid ?? '');
      setWifiHint(null);
    }
  }, [showSettingsSheet, settings.homeWifiSsid]);

  const totalCount = items.length;
  const checkedCount = items.filter((i) => i.isChecked).length;
  const remainingCount = totalCount - checkedCount;
  const allChecked = totalCount > 0 && remainingCount === 0;

  const handleUseCurrentWifi = () => {
    if (!permissions.fineLocationGranted) {
      onUpdatePermissions({
        ...permissions,
        fineLocationGranted: true,
        nearbyWifiGranted: true,
      });
      if (simulatedCurrentSsid) {
        setSsidInput(simulatedCurrentSsid);
        setWifiHint(`Standortfreigabe erteilt · Aktuelles WLAN „${simulatedCurrentSsid}“ übernommen`);
      } else {
        setWifiHint('Standortfreigabe erteilt · Aktuell kein WLAN verbunden');
      }
      return;
    }

    if (simulatedCurrentSsid) {
      setSsidInput(simulatedCurrentSsid);
      setWifiHint(`Aktuelles WLAN erkannt: ${simulatedCurrentSsid}`);
    } else {
      setWifiHint('Aktuell nicht mit einem WLAN verbunden (wechsle rechts im Test-Panel).');
    }
  };

  return (
    <div
      className={`relative flex min-h-[700px] flex-col overflow-hidden rounded-[28px] border bg-slate-50 shadow-sm transition-all duration-200 dark:bg-slate-900 ${
        isHighlighted
          ? 'border-blue-600 ring-4 ring-blue-600/20 dark:border-blue-400 dark:ring-blue-400/20'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Material 3 TopAppBar */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
        <span
          className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {phoneTab === 'checklist' ? 'LeavingCheck' : 'NFC-Tags beschreiben'}
        </span>

        <div className="flex items-center gap-1">
          {phoneTab === 'checklist' && (
            <button
              type="button"
              onClick={onManualReset}
              title="Alle Punkte zurücksetzen"
              aria-label="Alle Punkte zurücksetzen"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <RotateCcw className="h-5 w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSettingsSheet(true)}
            title="Einstellungen"
            aria-label="Einstellungen öffnen"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main Scrollable Content */}
      {phoneTab === 'checklist' ? (
        <div
          className="flex-1 space-y-3 overflow-y-auto p-4 pb-24"
          onClick={() => {
            if (openMenuId !== null) setOpenMenuId(null);
          }}
        >
        {/* Prominent Status Summary Card */}
        <div
          className={`flex items-center gap-4 rounded-2xl border p-4 transition-colors duration-200 ${
            totalCount === 0
              ? 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              : allChecked
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100'
                : 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900/80 dark:bg-amber-950/45 dark:text-amber-100'
          }`}
        >
          {allChecked ? (
            <CheckCircle2
              className="h-8 w-8 shrink-0 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle
              className="h-8 w-8 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <h2 className="text-base font-semibold leading-snug">
              {totalCount === 0
                ? 'Noch keine Prüfpunkte'
                : allChecked
                  ? 'Alles geprüft – bereit zum Gehen'
                  : `Noch ${remainingCount} von ${totalCount} Punkten offen`}
            </h2>
            <p className="mt-0.5 text-xs opacity-80 tabular-nums">
              {totalCount === 0
                ? 'Tippe auf + oder scanne einen NFC-Sticker.'
                : allChecked
                  ? `Alle ${totalCount} Prüfpunkte wurden bestätigt.`
                  : `${checkedCount} von ${totalCount} erledigt · Tippen oder NFC-Sticker scannen`}
            </p>
          </div>
        </div>

        {/* Checklist Items */}
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Deine Checkliste ist leer
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Lege über das Plus-Symbol einen Punkt an oder halte einen NFC-Sticker an das Gerät.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5" aria-label="Prüfpunkte">
            {items.map((item) => {
              const isMenuOpen = openMenuId === item.id;
              return (
                <li
                  key={item.id}
                  className={`relative rounded-2xl border transition-colors duration-150 ${
                    item.isChecked
                      ? 'border-emerald-200/80 bg-emerald-50/45 dark:border-emerald-900/60 dark:bg-emerald-950/25'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center gap-2 pr-1">
                    <button
                      type="button"
                      onClick={() => onToggleItem(item.id)}
                      className="flex min-h-[60px] flex-1 items-center gap-3.5 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                    >
                      {item.isChecked ? (
                        <CheckCircle2
                          className="h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="h-6 w-6 shrink-0 text-slate-400 dark:text-slate-500"
                          aria-hidden="true"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-sm font-medium ${
                            item.isChecked
                              ? 'text-slate-500 line-through dark:text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {item.title}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          <span>{formatLastChecked(item.lastCheckedTimestamp)}</span>
                          {item.nfcTagUid && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400"
                                title={`NFC-UID: ${item.nfcTagUid}`}
                              >
                                <Nfc className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>NFC</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        aria-label={`Optionen für ${item.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(isMenuOpen ? null : item.id);
                        }}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {isMenuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-2 top-11 z-20 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setRenameTarget(item);
                            }}
                            className="flex min-h-[40px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-4 w-4 text-slate-500" />
                            <span>Umbenennen</span>
                          </button>

                          {item.nfcTagUid && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onUnlinkNfcTag(item.id);
                              }}
                              className="flex min-h-[40px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Link2Off className="h-4 w-4 text-slate-500" />
                              <span>NFC-Verknüpfung entfernen</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onDeleteItem(item.id);
                            }}
                            className="flex min-h-[40px] w-full items-center gap-2.5 px-3.5 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>Löschen</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        </div>
      ) : (
        <div className="flex-1 space-y-3.5 overflow-y-auto p-4 pb-6">
          {/* Status Card for NFC Tag Writer */}
          {nfcWriteState.status === 'idle' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="flex items-start gap-3">
                <Nfc className="mt-0.5 h-6 w-6 shrink-0 text-blue-700 dark:text-blue-400" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    NFC-Sticker für Direktstart beschreiben
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Speichert Prüfpunkt-ID und Android Application Record (
                    <code className="font-mono text-[11px]">com.leavingcheck.app</code>) auf dem
                    Tag – öffnet LeavingCheck auch bei geschlossener App direkt und hakt ab.
                  </p>
                </div>
              </div>
            </div>
          )}

          {nfcWriteState.status === 'ready' && (
            <div className="rounded-2xl border border-blue-300 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950/60">
              <div className="flex items-start gap-3">
                <Nfc className="mt-0.5 h-6 w-6 shrink-0 text-blue-700 dark:text-blue-400" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold text-blue-950 dark:text-blue-100">
                    Bereit: „{nfcWriteState.itemTitle}“
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-blue-900/85 dark:text-blue-200/85">
                    Halte jetzt deinen NFC-Sticker ans Smartphone (oder klicke rechts im Simulator
                    auf einen Tag, um ihn mit NDEF + AAR zu beschreiben).
                  </p>
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={onCancelNfcWrite}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-900 hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-100"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Abbrechen</span>
                </button>
              </div>
            </div>
          )}

          {nfcWriteState.status === 'success' && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/60">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <div>
                  <h2 className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                    Sticker für „{nfcWriteState.itemTitle}“ beschrieben
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-900/85 dark:text-emerald-200/85">
                    UID <span className="font-mono">{nfcWriteState.tagUidHex}</span> · NDEF + AAR
                    gespeichert. Öffnet LeavingCheck künftig auch bei geschlossener App.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Create new item directly for NFC write */}
          <button
            type="button"
            onClick={() => {
              setAddDialogMode('nfc');
              setShowAddDialog(true);
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-100/80 px-4 py-2.5 text-xs font-semibold text-blue-900 transition-colors hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-100 dark:hover:bg-blue-950"
          >
            <Plus className="h-4 w-4" />
            <span>Neuen Prüfpunkt anlegen &amp; Tag beschreiben</span>
          </button>

          <div>
            <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Prüfpunkt zum Beschreiben auswählen
            </p>
            <ul className="space-y-2">
              {items.map((item) => {
                const isSelected =
                  nfcWriteState.status === 'ready' && nfcWriteState.itemId === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onStartNfcWrite(item)}
                      className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                          : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-800 dark:bg-slate-800/70 dark:hover:border-blue-800'
                      }`}
                    >
                      <Nfc
                        className={`h-5 w-5 shrink-0 ${
                          isSelected || item.nfcTagUid
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.title}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.nfcTagProgrammed
                            ? `AAR beschrieben (${item.nfcTagUid})`
                            : item.nfcTagUid
                              ? `Nur UID verknüpft (${item.nfcTagUid})`
                              : 'Noch kein Sticker · Tippen zum Beschreiben'}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {isSelected ? 'Aktiv' : 'Beschreiben'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* Snackbar Banner */}
      {snackbarMessage && (
        <div
          role="status"
          aria-live="polite"
          className="absolute bottom-20 left-4 right-4 z-20 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"
        >
          {snackbarMessage}
        </div>
      )}

      {/* Material 3 Floating Action Button (Checklist Tab only) */}
      {phoneTab === 'checklist' && (
        <button
          type="button"
          onClick={() => {
            setAddDialogMode('checklist');
            setShowAddDialog(true);
          }}
          aria-label="Prüfpunkt hinzufügen"
          className="absolute bottom-20 right-5 z-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-700 text-white shadow-md transition-transform duration-150 hover:bg-blue-800 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {/* Material 3 Bottom NavigationBar (2 Thumb-Zone Destinations) */}
      <nav
        aria-label="App-Navigation"
        className="grid h-16 shrink-0 grid-cols-2 border-t border-slate-200/80 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95"
      >
        <button
          type="button"
          onClick={() => {
            setPhoneTab('checklist');
            onCancelNfcWrite();
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            phoneTab === 'checklist'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <ListChecks className="h-5 w-5" aria-hidden="true" />
          <span>Checkliste</span>
        </button>

        <button
          type="button"
          onClick={() => setPhoneTab('nfc')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            phoneTab === 'nfc'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Nfc className="h-5 w-5" aria-hidden="true" />
          <span>NFC-Tags</span>
        </button>
      </nav>

      {/* Dialog: Add Item (Checklist or Direct NFC Write) */}
      {showAddDialog && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newItemTitle.trim()) {
                if (addDialogMode === 'nfc') {
                  onCreateItemAndStartNfcWrite(newItemTitle);
                } else {
                  onAddItem(newItemTitle);
                }
                setShowAddDialog(false);
              }
            }}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              {addDialogMode === 'nfc' ? 'Neuer Punkt für NFC-Tag' : 'Neuer Prüfpunkt'}
            </h3>
            <label className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Bezeichnung
            </label>
            <input
              ref={addInputRef}
              type="text"
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              placeholder="z. B. Kaffeemaschine aus"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddDialog(false)}
                className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={!newItemTitle.trim()}
                className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {addDialogMode === 'nfc' ? 'Anlegen & beschreiben' : 'Hinzufügen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dialog: Rename Item */}
      {renameTarget && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renameValue.trim()) {
                onRenameItem(renameTarget.id, renameValue);
                setRenameTarget(null);
              }
            }}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              Prüfpunkt umbenennen
            </h3>
            <label className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Neuer Name
            </label>
            <input
              ref={renameInputRef}
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={!renameValue.trim()}
                className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Speichern
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dialog: Auto-Created New NFC Tag */}
      {pendingNewNfcItem && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onConfirmNewNfcName(nfcDialogValue);
            }}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
              <Nfc className="h-5 w-5" aria-hidden="true" />
              <span className="font-mono text-xs tabular-nums">
                {pendingNewNfcItem.nfcTagUid}
              </span>
            </div>
            <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              Neuen NFC-Check benennen
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Sticker erkannt und sofort als erledigt markiert. Gib jetzt einen Namen ein (z. B.
              „Wohnungstür“).
            </p>
            <input
              ref={nfcInputRef}
              type="text"
              value={nfcDialogValue}
              onChange={(e) => setNfcDialogValue(e.target.value)}
              placeholder="z. B. Balkontür"
              className="mt-3.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              Bei Abbruch bleibt der Eintrag als „{pendingNewNfcItem.title}“ gespeichert.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onDismissNewNfcDialog}
                className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Speichern
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BottomSheet: Full Settings Menu */}
      {showSettingsSheet && (
        <div
          className="absolute inset-0 z-30 flex items-end bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setShowSettingsSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92%] w-full overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white px-5 pb-7 pt-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700"
            />

            <div className="flex items-center justify-between gap-3 pb-3">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Einstellungen
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsSheet(false)}
                aria-label="Einstellungen schließen"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 divide-y divide-slate-100 dark:divide-slate-800">
              {/* 1. Home Wi-Fi Return Reset with Grace Period */}
              <div className="space-y-3">
                <ToggleSettingRow
                  label="Reset bei Rückkehr ins Heim-WLAN"
                  description="Setzt alle Haken erst dann zurück, wenn du nach einer Abwesenheit wieder im Heim-WLAN bist – niemals unterwegs."
                  checked={settings.homeWifiResetEnabled}
                  onChange={onToggleHomeWifiReset}
                />

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Heim-WLAN-Name (SSID)
                  </label>
                  <input
                    type="text"
                    value={ssidInput}
                    onChange={(e) => setSsidInput(e.target.value)}
                    placeholder="z. B. FRITZ!Box-Zuhause"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleUseCurrentWifi}
                    className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    <LocateFixed className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                    <span>Aktuelles WLAN</span>
                  </button>
                  <button
                    type="button"
                    disabled={!ssidInput.trim()}
                    onClick={() => onSaveHomeWifiSsid(ssidInput)}
                    className="min-h-[40px] flex-1 rounded-xl bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    SSID speichern
                  </button>
                </div>

                {wifiHint && (
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-400">{wifiHint}</p>
                )}

                {settings.homeWifiResetEnabled && (
                  <div className="space-y-2 pt-1">
                    <div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Mindest-Abwesenheitszeit (Karenzzeit)
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        Verhindert einen Reset bei Rückkehr, wenn du nur kurz den Müll rausgebracht
                        hast.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {MIN_AWAY_PRESETS.map((minutes) => {
                        const active = settings.minAwayMinutesForReset === minutes;
                        const label =
                          minutes === 0 ? 'Sofort' : minutes === 60 ? '1 Std.' : `${minutes} Min.`;
                        return (
                          <button
                            key={minutes}
                            type="button"
                            onClick={() => onSelectMinAwayMinutes(minutes)}
                            className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                              active
                                ? 'border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Hinweis: Android verlangt für den WLAN-Namen die Standortfreigabe
                  (ACCESS_FINE_LOCATION / ACCESS_BACKGROUND_LOCATION). Es werden keine GPS-Daten
                  gespeichert.
                </p>
              </div>

              {/* 2. Daily Fixed Time Reset */}
              <div className="space-y-3 pt-4">
                <ToggleSettingRow
                  label="Täglicher Reset zur festen Uhrzeit"
                  description="Setzt alle Haken einmal täglich ab der eingestellten Uhrzeit automatisch zurück – völlig unabhängig vom WLAN. Zeitstempel bleiben erhalten."
                  checked={settings.dailyTimeResetEnabled}
                  onChange={(enabled) => onUpdateDailyTimeReset(enabled)}
                />

                {settings.dailyTimeResetEnabled && (
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="daily-reset-time"
                      className="text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Uhrzeit für Reset
                    </label>
                    <input
                      id="daily-reset-time"
                      type="time"
                      value={settings.dailyResetTime}
                      onChange={(e) => {
                        if (e.target.value) {
                          onUpdateDailyTimeReset(true, e.target.value);
                        }
                      }}
                      className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>

              {/* 3. Dark Mode / Appearance */}
              <div className="space-y-2.5 pt-4">
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Erscheinungsbild (Dark Mode)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Wechselt zwischen dem Systemdesign, hellem oder dunklem Modus.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {(
                    [
                      { id: 'system', label: 'System' },
                      { id: 'light', label: 'Hell' },
                      { id: 'dark', label: 'Dunkel' },
                    ] as { id: AppThemeMode; label: string }[]
                  ).map((option) => {
                    const active = settings.themeMode === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => onSelectThemeMode(option.id)}
                        className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Short In-App Guide */}
              <div className="space-y-1.5 pt-4">
                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <BookOpen className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <span>Kurzanleitung</span>
                </div>
                <ul className="space-y-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  <li>
                    • Tippe auf einen Punkt oder halte einen NFC-Sticker ans Gerät, um ihn sofort
                    abzuhaken.
                  </li>
                  <li>
                    • Unbekannte NFC-Sticker legen automatisch einen neuen Check an und fragen
                    direkt nach dem Namen.
                  </li>
                  <li>
                    • Homescreen-Widget: Lang auf den Android-Startbildschirm tippen → Widgets →
                    LeavingCheck (2×1 bis 4×2).
                  </li>
                  <li>
                    • Jeder Reset entfernt nur die Haken – der letzte Prüfzeitpunkt bleibt als
                    Verlauf erhalten.
                  </li>
                </ul>
              </div>

              {/* 5. GitHub Link & Version */}
              <div className="space-y-2 pt-4">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <span>GitHub: raphuchur/LeavingCheck</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <p className="text-center font-mono text-[11px] text-slate-400">
                  APK-Muster: leavingCheck_1.0.x.apk
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ToggleSettingRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleSettingRow({ label, description, checked, onChange }: ToggleSettingRowProps) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</div>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
          checked ? 'bg-blue-700 dark:bg-blue-500' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}
