/**
 * Calendar date helpers. All arithmetic is UTC arithmetic on the date only, so time zones and
 * daylight saving never affect the result.
 */
import type { LocalDate, Weekday } from "./types";

const DAY_MS = 86_400_000;

function toUtcMs(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function fromUtcMs(ms: number): LocalDate {
  return new Date(ms).toISOString().slice(0, 10) as LocalDate;
}

/** True for a real calendar date written as `YYYY-MM-DD`. */
export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  // Impossible dates such as 2027-02-30 roll over, so they don't survive the round trip.
  return fromUtcMs(toUtcMs(value)) === value;
}

export function parseLocalDate(value: string): LocalDate | null {
  return isLocalDate(value) ? value : null;
}

/** Like `parseLocalDate`, but throws. For values written in code. */
export function localDate(value: string): LocalDate {
  if (!isLocalDate(value)) throw new RangeError(`Invalid date: ${value}`);
  return value;
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromUtcMs(toUtcMs(date) + days * DAY_MS);
}

/** Number of days from `from` to `to`; negative when `to` is earlier. */
export function diffDays(from: LocalDate, to: LocalDate): number {
  return (toUtcMs(to) - toUtcMs(from)) / DAY_MS;
}

/** 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(date: LocalDate): Weekday {
  return new Date(toUtcMs(date)).getUTCDay() as Weekday;
}

/** Every date from `start` up to, but not including, `end`. */
export function eachDay(start: LocalDate, end: LocalDate): LocalDate[] {
  return Array.from({ length: Math.max(0, diffDays(start, end)) }, (_, i) => addDays(start, i));
}
