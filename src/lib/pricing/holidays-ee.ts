/** Estonian public holidays (riigipühad). Change this module if the law changes. */
import { addDays, localDate } from "./dates";
import type { LocalDate } from "./types";

/** `MM-DD` of the holidays that fall on the same date every year. */
const FIXED = ["01-01", "02-24", "05-01", "06-23", "06-24", "08-20", "12-24", "12-25", "12-26"];

const cache = new Map<number, ReadonlySet<LocalDate>>();

/** Easter Sunday by the anonymous Gregorian algorithm. */
export function easterSunday(year: number): LocalDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return localDate(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
}

export function estonianHolidays(year: number): ReadonlySet<LocalDate> {
  let holidays = cache.get(year);
  if (!holidays) {
    const easter = easterSunday(year);
    holidays = new Set([
      ...FIXED.map((monthDay) => localDate(`${year}-${monthDay}`)),
      addDays(easter, -2), // Good Friday
      easter,
      addDays(easter, 49), // Pentecost
    ]);
    cache.set(year, holidays);
  }
  return holidays;
}

export function isEstonianHoliday(date: LocalDate): boolean {
  return estonianHolidays(Number(date.slice(0, 4))).has(date);
}
