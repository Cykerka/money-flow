/**
 * Date utilities — pure functions over ISO date strings ('YYYY-MM-DD').
 *
 * Conventions (deterministic, documented, no timezone dependency):
 * - All dates are UTC calendar dates; string comparison of ISO dates is chronological.
 * - A month is a fixed 30 days, a year 360 days (financial approximation used
 *   consistently across the whole engine; UI may display calendar months).
 * - The engine never reads the current time; `asOf` is always passed in explicitly.
 */

const MS_PER_DAY = 86_400_000;

export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = 360;

export class DateError extends Error {}

export function parseISODate(iso: string): Date {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    throw new DateError(`Invalid ISO date: ${iso}`);
  }
  const [y, m, d] = parts;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw new DateError(`Invalid ISO date: ${iso}`);
  }
  return date;
}

export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / MS_PER_DAY);
}

export function addDays(iso: string, days: number): string {
  return toISODate(new Date(parseISODate(iso).getTime() + days * MS_PER_DAY));
}

function daysInMonthUTC(date: Date): number {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
}

/** Adds calendar months, clamping the day to the target month's length (e.g. Jan 31 + 1mo = Feb 28/29). */
export function addMonths(iso: string, months: number): string {
  const d = parseISODate(iso);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const day = Math.min(d.getUTCDate(), daysInMonthUTC(target));
  return toISODate(new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), day)));
}

export function startOfMonth(iso: string): string {
  const d = parseISODate(iso);
  return toISODate(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)));
}

export function endOfMonth(iso: string): string {
  return addDays(startOfMonth(addMonths(iso, 1)), -1);
}

/** Fractional months between two dates, using the fixed 30-day month convention. */
export function monthsBetween(from: string, to: string): number {
  return daysBetween(from, to) / DAYS_PER_MONTH;
}

/** True if `date` is in [fromInclusive, toExclusive). */
export function isWithin(date: string, fromInclusive: string, toExclusive: string): boolean {
  return date >= fromInclusive && date < toExclusive;
}

export type Frequency = 'weekly' | 'biweekly' | 'monthly';

/**
 * Next occurrence of a scheduled date strictly AFTER `from` (exclusive),
 * advancing by the given frequency. Today's occurrence is skipped on purpose:
 * income landing today is treated as already received / handled elsewhere.
 */
export function nextOccurrence(from: string, scheduledDate: string, frequency: Frequency): string {
  let d = scheduledDate;
  let guard = 0;
  while (daysBetween(from, d) <= 0) {
    d = frequency === 'weekly' ? addDays(d, 7) : frequency === 'biweekly' ? addDays(d, 14) : addMonths(d, 1);
    guard += 1;
    if (guard > 10000) throw new DateError('nextOccurrence: too many iterations');
  }
  return d;
}

/** Nominal monthly amount for a schedule amount with the given frequency (52/12 and 26/12 weeks per year). */
export function toMonthlyAmount(amount: number, frequency: Frequency): number {
  if (frequency === 'monthly') return amount;
  if (frequency === 'biweekly') return Math.round((amount * 26) / 12);
  return Math.round((amount * 52) / 12);
}
