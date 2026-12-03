import { NfcRecordInfo, NfcTagDetails } from '../types/leavingCheck';

const LEAVING_CHECK_MIME = 'application/vnd.com.leavingcheck.check';
const LEAVING_CHECK_PKG = 'com.leavingcheck.app';

const MANUFACTURER_MAP: Record<number, string> = {
  0x01: 'Motorola',
  0x02: 'STMicroelectronics',
  0x03: 'Hitachi',
  0x04: 'NXP Semiconductors',
  0x05: 'Infineon Technologies',
  0x06: 'Cylink',
  0x07: 'Texas Instruments',
  0x08: 'Fujitsu',
  0x09: 'Matsushita / Panasonic',
  0x0a: 'NEC',
  0x16: 'EM Microelectronic',
  0x33: 'Sony',
  0x53: 'Broadcom',
  0x7a: 'ams AG',
};

function parseUidBytes(uidHex: string | null): number[] {
  if (!uidHex) return [];
  return uidHex
    .split(/[:\s-]+/)
    .map((part) => Number.parseInt(part, 16))
    .filter((num) => !Number.isNaN(num) && num >= 0 && num <= 255);
}

export function resolveManufacturerFromUid(uidHex: string | null): string | null {
  const bytes = parseUidBytes(uidHex);
  if (bytes.length === 0) return null;
  if (bytes.length === 4 && bytes[0] === 0x08) {
    return 'Random UID (ISO 14443-3A)';
  }
  return MANUFACTURER_MAP[bytes[0]] ?? null;
}

function toHexPreview(text: string, maxBytes = 64): string {
  const bytes = Array.from(new TextEncoder().encode(text));
  if (bytes.length === 0) return '—';
  const slice = bytes.slice(0, maxBytes);
  const hex = slice.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  return bytes.length > maxBytes ? `${hex} … (+${bytes.length - maxBytes} B)` : hex;
}

function utf8Len(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function getTagUsagePercent(details: NfcTagDetails): number {
  if (details.maxBytes <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((details.usedBytes / details.maxBytes) * 100)));
}

export function getTagFreeBytes(details: NfcTagDetails): number {
  if (details.maxBytes <= 0) return 0;
  return Math.max(0, details.maxBytes - details.usedBytes);
}

export function buildSimulatedLeavingCheckTagDetails(params: {
  uidHex: string;
  chipModel?: 'NTAG213' | 'NTAG215' | 'NTAG216';
  version: number;
  itemIdPrefix: string;
  homeShareKey: string;
  homeName: string;
  itemTitle: string;
  wifiSsid: string | null;
  inspectedAtEpochMillis?: number;
}): NfcTagDetails {
  const chip = params.chipModel ?? 'NTAG215';
  const maxBytes = chip === 'NTAG213' ? 137 : chip === 'NTAG216' ? 868 : 492;
  const uidBytes = parseUidBytes(params.uidHex);

  const payloadString =
    params.version >= 3
      ? `3|${params.itemIdPrefix}|${params.homeShareKey}|${params.homeName}|${params.itemTitle}|${params.wifiSsid ?? ''}`
      : params.version === 2
        ? `2|${params.itemIdPrefix}|${params.homeShareKey}|${params.homeName}|${params.itemTitle}`
        : params.itemIdPrefix;

  const mimeByteSize = 3 + utf8Len(LEAVING_CHECK_MIME) + utf8Len(payloadString);
  const aarByteSize = 3 + utf8Len('android.com:pkg') + utf8Len(LEAVING_CHECK_PKG);

  const records: NfcRecordInfo[] = [
    {
      index: 1,
      tnfLabel: 'MIME Media',
      typeLabel: LEAVING_CHECK_MIME,
      byteSize: mimeByteSize,
      decodedValue: payloadString,
      rawHexPreview: toHexPreview(payloadString),
      rawUtf8Preview: payloadString,
    },
    {
      index: 2,
      tnfLabel: 'External',
      typeLabel: 'Android App Record (AAR)',
      byteSize: aarByteSize,
      decodedValue: LEAVING_CHECK_PKG,
      rawHexPreview: toHexPreview(LEAVING_CHECK_PKG),
      rawUtf8Preview: LEAVING_CHECK_PKG,
    },
  ];

  const usedBytes = Math.min(maxBytes, mimeByteSize + aarByteSize);

  return {
    uidHex: params.uidHex.toUpperCase(),
    uidByteLength: uidBytes.length || 7,
    manufacturer: resolveManufacturerFromUid(params.uidHex) ?? 'NXP Semiconductors',
    chipModel: chip,
    nfcForumType: 'NFC Forum Type 2',
    usedBytes,
    maxBytes,
    isWritable: true,
    canMakeReadOnly: true,
    isNdefFormatted: true,
    technologies: ['NfcA', 'MifareUltralight', 'Ndef'],
    atqaHex: '0x44 0x00',
    sakHex: '0x00',
    maxTransceiveLength: 253,
    ndefRecordCount: records.length,
    records,
    leavingCheckFormatVersion: params.version,
    leavingCheckItemIdPrefix: params.itemIdPrefix,
    leavingCheckHomeKey: params.homeShareKey,
    leavingCheckHomeName: params.homeName,
    leavingCheckItemTitle: params.itemTitle,
    leavingCheckWifiSsid: params.wifiSsid,
    aarPackageName: LEAVING_CHECK_PKG,
    inspectedAtEpochMillis: params.inspectedAtEpochMillis ?? Date.now(),
  };
}

export function buildSimulatedForeignInspectTag(
  preset: 'url_ntag215' | 'blank_ntag213' | 'readonly_st25tv'
): NfcTagDetails {
  const now = Date.now();
  if (preset === 'blank_ntag213') {
    return {
      uidHex: '04:91:3C:2A:B0:44:81',
      uidByteLength: 7,
      manufacturer: 'NXP Semiconductors',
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
  }

  if (preset === 'readonly_st25tv') {
    const uriText = 'https://github.com/raphuchur/LeavingCheck';
    const noteText = '[de] Haustür-Info · Schreibgeschützter Werkstag';
    return {
      uidHex: '02:E0:04:01:55:89:2B:10',
      uidByteLength: 8,
      manufacturer: 'STMicroelectronics',
      chipModel: 'ISO 15693 (NFC-V)',
      nfcForumType: 'NFC Forum Type 5',
      usedBytes: 86,
      maxBytes: 256,
      isWritable: false,
      canMakeReadOnly: false,
      isNdefFormatted: true,
      technologies: ['NfcV', 'Ndef'],
      atqaHex: null,
      sakHex: null,
      maxTransceiveLength: 253,
      ndefRecordCount: 2,
      records: [
        {
          index: 1,
          tnfLabel: 'Well-Known',
          typeLabel: 'URI (U)',
          byteSize: 38,
          decodedValue: uriText,
          rawHexPreview: `04 ${toHexPreview('github.com/raphuchur/LeavingCheck')}`,
          rawUtf8Preview: uriText,
        },
        {
          index: 2,
          tnfLabel: 'Well-Known',
          typeLabel: 'Text (T)',
          byteSize: 48,
          decodedValue: noteText,
          rawHexPreview: toHexPreview(noteText),
          rawUtf8Preview: noteText,
        },
      ],
      leavingCheckFormatVersion: null,
      leavingCheckItemIdPrefix: null,
      leavingCheckHomeKey: null,
      leavingCheckHomeName: null,
      leavingCheckItemTitle: null,
      leavingCheckWifiSsid: null,
      aarPackageName: null,
      inspectedAtEpochMillis: now,
    };
  }

  const url = 'https://example.com/smart-home/entrance';
  return {
    uidHex: '04:7C:12:A8:3E:90:80',
    uidByteLength: 7,
    manufacturer: 'NXP Semiconductors',
    chipModel: 'NTAG215',
    nfcForumType: 'NFC Forum Type 2',
    usedBytes: 41,
    maxBytes: 492,
    isWritable: true,
    canMakeReadOnly: true,
    isNdefFormatted: true,
    technologies: ['NfcA', 'MifareUltralight', 'Ndef'],
    atqaHex: '0x44 0x00',
    sakHex: '0x00',
    maxTransceiveLength: 253,
    ndefRecordCount: 1,
    records: [
      {
        index: 1,
        tnfLabel: 'Well-Known',
        typeLabel: 'URI (U)',
        byteSize: 41,
        decodedValue: url,
        rawHexPreview: `04 ${toHexPreview('example.com/smart-home/entrance')}`,
        rawUtf8Preview: url,
      },
    ],
    leavingCheckFormatVersion: null,
    leavingCheckItemIdPrefix: null,
    leavingCheckHomeKey: null,
    leavingCheckHomeName: null,
    leavingCheckItemTitle: null,
    leavingCheckWifiSsid: null,
    aarPackageName: null,
    inspectedAtEpochMillis: now,
  };
}
