export function formatLastChecked(timestamp: number | null, now: number = Date.now()): string {
  if (timestamp === null) {
    return 'Noch nie geprüft';
  }

  const diffMs = Math.max(0, now - timestamp);
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) {
    return 'Gerade eben';
  }
  if (diffMin < 60) {
    return `Vor ${diffMin} Min.`;
  }

  return formatWidgetTimestamp(timestamp, now);
}

export function formatWidgetTimestamp(timestamp: number | null, now: number = Date.now()): string {
  if (timestamp === null) {
    return 'Noch nie geprüft';
  }

  const date = new Date(timestamp);
  const current = new Date(now);
  const timeStr = date.toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const isSameDay =
    date.getFullYear() === current.getFullYear() &&
    date.getMonth() === current.getMonth() &&
    date.getDate() === current.getDate();

  if (isSameDay) {
    return `Heute, ${timeStr} Uhr`;
  }

  const yesterday = new Date(current);
  yesterday.setDate(current.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) {
    return `Gestern, ${timeStr} Uhr`;
  }

  const dateStr = date.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
  });

  return `${dateStr}., ${timeStr} Uhr`;
}

export function generateRandomNfcUid(): string {
  const bytes = new Uint8Array(7);
  bytes[0] = 0x04;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes.subarray(1));
  } else {
    for (let i = 1; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(':');
}
