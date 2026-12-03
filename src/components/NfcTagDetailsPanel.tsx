import { useState } from 'react';
import { Code2 } from 'lucide-react';
import { NfcTagDetails } from '../types/leavingCheck';
import { AppTranslator } from '../utils/i18n';
import { getTagFreeBytes, getTagUsagePercent } from '../utils/nfcInspector';

interface NfcTagDetailsPanelProps {
  details: NfcTagDetails;
  i18n: AppTranslator;
}

export function NfcTagDetailsPanel({ details, i18n }: NfcTagDetailsPanelProps) {
  const [showRawData, setShowRawData] = useState(false);

  const usagePercent = getTagUsagePercent(details);
  const freeBytes = getTagFreeBytes(details);
  const barColorClass =
    usagePercent >= 95
      ? 'bg-red-600 dark:bg-red-500'
      : usagePercent >= 85
        ? 'bg-amber-600 dark:bg-amber-400'
        : 'bg-blue-700 dark:bg-blue-500';
  const statusTextClass =
    usagePercent >= 95
      ? 'text-red-700 dark:text-red-400'
      : usagePercent >= 85
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-slate-500 dark:text-slate-400';
  const capacityStatusLabel =
    details.maxBytes <= 0
      ? null
      : usagePercent >= 95
        ? i18n.t('nfc.inspect_storage_status_full')
        : usagePercent >= 85
          ? i18n.t('nfc.inspect_storage_status_tight')
          : null;

  const writeStatusText = !details.isNdefFormatted
    ? i18n.t('nfc.inspect_write_unformatted')
    : details.isWritable && details.canMakeReadOnly
      ? i18n.t('nfc.inspect_write_writable_lockable')
      : details.isWritable
        ? i18n.t('nfc.inspect_write_writable')
        : i18n.t('nfc.inspect_write_readonly');

  const rfParts = [
    details.atqaHex ? `ATQA ${details.atqaHex}` : null,
    details.sakHex ? `SAK ${details.sakHex}` : null,
    details.maxTransceiveLength ? `Max ${details.maxTransceiveLength} B` : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <div className="space-y-3 text-xs">
      {/* 1. Storage Usage */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            {i18n.t('nfc.inspect_storage_title')}
          </span>
          {capacityStatusLabel && (
            <span className={`font-semibold ${statusTextClass}`}>{capacityStatusLabel}</span>
          )}
        </div>

        {details.maxBytes > 0 ? (
          <>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
              role="progressbar"
              aria-valuenow={usagePercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full rounded-full transition-all duration-200 ${barColorClass}`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
            <p className="font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-300">
              {i18n.t('nfc.inspect_storage_summary', {
                used: details.usedBytes,
                max: details.maxBytes,
                percent: usagePercent,
                free: freeBytes,
              })}
            </p>
          </>
        ) : (
          <p className="font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-300">
            {i18n.t('nfc.inspect_storage_unknown', { used: details.usedBytes })}
          </p>
        )}
      </div>

      {/* 2. Hardware & Chip */}
      <div className="space-y-1 border-t border-slate-200/80 pt-2.5 dark:border-slate-700/80">
        <div className="pb-0.5 font-semibold text-slate-800 dark:text-slate-100">
          {i18n.t('nfc.inspect_section_hardware')}
        </div>
        <DetailRow
          label={i18n.t('nfc.inspect_field_chip')}
          value={details.chipModel ?? i18n.t('nfc.inspect_unknown')}
        />
        <DetailRow
          label={i18n.t('nfc.inspect_field_manufacturer')}
          value={details.manufacturer ?? i18n.t('nfc.inspect_unknown')}
        />
        {details.uidHex && (
          <DetailRow
            label={i18n.t('nfc.inspect_field_uid')}
            value={
              details.uidByteLength > 0
                ? i18n.t('nfc.inspect_field_uid_value', {
                    uid: details.uidHex,
                    bytes: details.uidByteLength,
                  })
                : details.uidHex
            }
            monospace
          />
        )}
        {details.nfcForumType && (
          <DetailRow label={i18n.t('nfc.inspect_field_forum_type')} value={details.nfcForumType} />
        )}
        <DetailRow label={i18n.t('nfc.inspect_field_write_status')} value={writeStatusText} />
        {rfParts.length > 0 && (
          <DetailRow
            label={i18n.t('nfc.inspect_field_rf')}
            value={rfParts.join(' · ')}
            monospace
          />
        )}
        {details.technologies.length > 0 && (
          <DetailRow
            label={i18n.t('nfc.inspect_field_tech')}
            value={details.technologies.join(' · ')}
            monospace
          />
        )}
        <DetailRow
          label={i18n.t('nfc.inspect_field_inspected')}
          value={i18n.formatLastChecked(details.inspectedAtEpochMillis)}
        />
      </div>

      {/* 3. LeavingCheck Payload */}
      {(details.leavingCheckFormatVersion !== null || details.aarPackageName !== null) && (
        <div className="space-y-1 border-t border-slate-200/80 pt-2.5 dark:border-slate-700/80">
          <div className="pb-0.5 font-semibold text-slate-800 dark:text-slate-100">
            {i18n.t('nfc.inspect_section_payload')}
          </div>
          {details.leavingCheckFormatVersion !== null && (
            <DetailRow
              label={i18n.t('nfc.inspect_field_format')}
              value={`Offline v${details.leavingCheckFormatVersion}${
                details.leavingCheckItemIdPrefix ? ` · ID ${details.leavingCheckItemIdPrefix}` : ''
              }`}
              monospace
            />
          )}
          {details.leavingCheckHomeName && (
            <DetailRow
              label={i18n.t('nfc.inspect_field_home')}
              value={`${details.leavingCheckHomeName}${
                details.leavingCheckHomeKey ? ` (${details.leavingCheckHomeKey})` : ''
              }`}
            />
          )}
          {details.leavingCheckItemTitle && (
            <DetailRow
              label={i18n.t('nfc.inspect_field_item')}
              value={details.leavingCheckItemTitle}
            />
          )}
          {details.leavingCheckFormatVersion !== null && (
            <DetailRow
              label={i18n.t('nfc.inspect_field_wifi')}
              value={details.leavingCheckWifiSsid ?? i18n.t('nfc.inspect_field_wifi_none')}
            />
          )}
          <DetailRow
            label={i18n.t('nfc.inspect_field_aar')}
            value={
              details.aarPackageName
                ? i18n.t('nfc.inspect_aar_present', { pkg: details.aarPackageName })
                : i18n.t('nfc.inspect_aar_missing')
            }
            monospace={Boolean(details.aarPackageName)}
          />
        </div>
      )}

      {/* 4. All Contained NDEF Records & Secondary Raw Data Toggle */}
      <div className="space-y-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-700/80">
        <div className="font-semibold text-slate-800 dark:text-slate-100">
          {i18n.t('nfc.inspect_section_records', { count: details.records.length })}
        </div>

        {details.records.length === 0 ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {i18n.t('nfc.inspect_records_empty')}
          </p>
        ) : (
          <div className="space-y-2">
            {details.records.map((record, idx) => (
              <div
                key={`${record.index}-${record.typeLabel}`}
                className={
                  idx > 0 ? 'border-t border-slate-200/60 pt-2 dark:border-slate-700/60' : ''
                }
              >
                <div className="font-mono text-[11px] font-medium text-blue-700 tabular-nums dark:text-blue-400">
                  {i18n.t('nfc.inspect_record_header', {
                    index: record.index,
                    tnf: record.tnfLabel,
                    bytes: record.byteSize,
                  })}
                </div>
                <div className="mt-0.5 break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {record.typeLabel}
                </div>
                <div className="mt-0.5 break-words text-[11px] text-slate-900 dark:text-slate-100">
                  {record.decodedValue}
                </div>

                {showRawData && (
                  <div className="mt-1.5 space-y-1 rounded-lg bg-slate-100/90 p-2 font-mono text-[10px] leading-relaxed text-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
                    <div className="break-all">HEX: {record.rawHexPreview}</div>
                    <div className="break-all">UTF-8: {record.rawUtf8Preview}</div>
                  </div>
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={() => setShowRawData((prev) => !prev)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-1.5 py-1 text-[11px] font-semibold text-blue-700 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50"
            >
              <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {showRawData
                  ? i18n.t('nfc.inspect_raw_toggle_hide')
                  : i18n.t('nfc.inspect_raw_toggle_show')}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  monospace = false,
}: {
  label: string;
  value: string;
  monospace?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-0.5">
      <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">{label}</span>
      <span
        className={`break-all text-right text-[11px] font-medium text-slate-900 dark:text-slate-100 ${
          monospace ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value}
      </span>
    </div>
  );
}
