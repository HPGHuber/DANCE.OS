const BERLIN_TZ = 'Europe/Berlin';

/**
 * Returns today's ISO date string (YYYY-MM-DD) in Europe/Berlin timezone.
 */
export function todayBerlinISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BERLIN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Returns the day offset between an ISO date (YYYY-MM-DD) and today in Europe/Berlin.
 * 0 = today, 1 = tomorrow, -1 = yesterday.
 */
export function daysFromTodayBerlin(isoDate: string, now: Date = new Date()): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 9999;
  const today = todayBerlinISO(now);
  const [ty, tm, td] = today.split('-').map(Number);
  const [ey, em, ed] = isoDate.split('-').map(Number);
  const tUtc = Date.UTC(ty, tm - 1, td);
  const eUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((eUtc - tUtc) / 86_400_000);
}

/**
 * Dynamically computes the relative badge (HEUTE, MORGEN, DIESE WOCHE, SILVESTER, VERGANGEN)
 * instead of relying on hardcoded static badges in JSON.
 */
export function computeDynamicBadge(isoDate: string, title = '', now: Date = new Date()): string | null {
  const diff = daysFromTodayBerlin(isoDate, now);
  if (diff < 0) return 'VERGANGEN';
  if (diff === 0) return 'HEUTE';
  if (diff === 1) return 'MORGEN';
  if (isoDate.endsWith('-12-31') || /silvester/i.test(title)) return 'SILVESTER';
  if (diff <= 6) return 'DIESE WOCHE';
  return null;
}

export function isPastEvent(isoDate: string, now: Date = new Date()): boolean {
  return daysFromTodayBerlin(isoDate, now) < 0;
}

export function formatDateDE(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '–';
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('de-DE', {
    timeZone: BERLIN_TZ,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDayMonthDE(isoDate: string): { day: string; month: string; weekday: string } {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { day: '--', month: '---', weekday: '--' };
  }
  const d = new Date(`${isoDate}T12:00:00Z`);
  const day = isoDate.slice(8, 10);
  const month = d
    .toLocaleDateString('de-DE', { timeZone: BERLIN_TZ, month: 'short' })
    .replace('.', '')
    .toUpperCase();
  const weekday = d
    .toLocaleDateString('de-DE', { timeZone: BERLIN_TZ, weekday: 'short' })
    .replace('.', '')
    .toUpperCase();
  return { day, month, weekday };
}
