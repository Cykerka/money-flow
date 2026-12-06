/**
 * Local calendar date helpers — the app always uses the device clock (spec §5).
 * The engine works with ISO date *labels* treated as UTC calendar dates; the
 * label for "today" must be the user's local date, not the UTC instant.
 * `new Date().toISOString()` would show yesterday after midnight in UTC+ timezones.
 */
export function todayISO(): string {
  return dateISO(new Date());
}

export function yesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dateISO(d);
}

export function dateISO(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${day}`;
}

/** Validates a strict 'YYYY-MM-DD' calendar label. */
export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

const DAY_MS = 86_400_000;

/** ISO calendar label → UTC midnight timestamp (labels are timezone-free). */
export function isoToUtc(value: string): number {
  return Date.parse(`${value}T00:00:00Z`);
}

/** Whole calendar days between two ISO labels (b − a). */
export function daysBetweenISO(a: string, b: string): number {
  return Math.round((isoToUtc(b) - isoToUtc(a)) / DAY_MS);
}

/** Adds days to an ISO calendar label, staying in UTC date space. */
export function addDaysISO(value: string, days: number): string {
  return new Date(isoToUtc(value) + days * DAY_MS).toISOString().slice(0, 10);
}
