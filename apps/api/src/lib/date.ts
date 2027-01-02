export const BANGKOK_TIMEZONE = 'Asia/Bangkok';

/**
 * Format a Date as YYYY-MM-DD in Thailand timezone (Asia/Bangkok, UTC+7).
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
 * Return ISO weekday (1 = Monday .. 7 = Sunday) for a YYYY-MM-DD date string.
 */
export function getIsoDayOfWeekFromIso(isoDate: string): number {
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

/**
 * Shift a YYYY-MM-DD date string by `deltaDays` calendar days.
 */
export function addDaysIso(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}
