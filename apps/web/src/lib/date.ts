export const BANGKOK_TIMEZONE = 'Asia/Bangkok';

/**
 * Return YYYY-MM-DD in Thailand timezone (Asia/Bangkok, UTC+7).
 */
export function getBangkokDateIso(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BANGKOK_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Shift a YYYY-MM-DD date string by `deltaDays` calendar days.
 */
export function addDaysIso(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Format compact Thai date & time string for the top-right realtime clock.
 */
export function formatBangkokDateTime(date: Date): { dateText: string; timeText: string } {
  const dateText = new Intl.DateTimeFormat('th-TH', {
    timeZone: BANGKOK_TIMEZONE,
    day: 'numeric',
    month: 'short',
  }).format(date);
  const timeText = new Intl.DateTimeFormat('th-TH', {
    timeZone: BANGKOK_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
  return { dateText, timeText };
}
