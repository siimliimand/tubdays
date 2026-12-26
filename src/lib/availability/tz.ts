import { asInstant, type Instant, type LocalDate, type LocalTime } from "./types";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const TALLINN = "Europe/Tallinn";
const formats = new Map<string, Intl.DateTimeFormat>();

/** Throws RangeError for a zone name `Intl` does not know. */
function formatFor(timeZone: string): Intl.DateTimeFormat {
  let format = formats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    formats.set(timeZone, format);
  }
  return format;
}

/** The wall clock in `timeZone` at `ms`, encoded as if it were UTC (minute precision). */
function wallClock(ms: number, timeZone: string): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of formatFor(timeZone).formatToParts(ms)) parts[type] = Number(value);
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}

const offsetAt = (ms: number, timeZone: string) =>
  wallClock(ms, timeZone) - Math.floor(ms / MINUTE) * MINUTE;

function parseDate(date: LocalDate): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const ms = match ? Date.UTC(+match[1], +match[2] - 1, +match[3]) : NaN;
  // Date.UTC rolls 30 February over into March, so compare the result back.
  if (Number.isNaN(ms) || formatDate(ms) !== date) throw new RangeError(`Invalid date: ${date}`);
  return ms;
}

function parseTime(time: LocalTime): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) throw new RangeError(`Invalid time: ${time}`);
  return (+match[1] * 60 + +match[2]) * MINUTE;
}

const formatDate = (utcMs: number) => new Date(utcMs).toISOString().slice(0, 10) as LocalDate;

export function addDays(date: LocalDate, days: number): LocalDate {
  return formatDate(parseDate(date) + days * DAY);
}

/**
 * A wall clock time (encoded as if it were UTC, on a whole minute) in an IANA zone, as UTC.
 * A time skipped in spring maps to the first instant after the gap.
 * A time repeated in autumn maps to the earlier instant.
 */
export function wallToUtc(wall: number, timeZone: string = TALLINN): Instant {
  // There is at most one clock change within a day either side.
  const before = offsetAt(wall - DAY, timeZone);
  const after = offsetAt(wall + DAY, timeZone);

  const matches = [wall - before, wall - after].filter((ms) => wallClock(ms, timeZone) === wall);
  if (matches.length > 0) return asInstant(Math.min(...matches));

  // In the gap: search for the minute where the offset changes.
  let low = wall - after;
  let high = wall - before;
  while (high - low > MINUTE) {
    const middle = low + Math.floor((high - low) / (2 * MINUTE)) * MINUTE;
    if (offsetAt(middle, timeZone) === before) low = middle;
    else high = middle;
  }
  return asInstant(high);
}

/** Tallinn local date and time to UTC, with the gap and repeat rules of `wallToUtc`. */
export function toInstant(date: LocalDate, time: LocalTime): Instant {
  return wallToUtc(parseDate(date) + parseTime(time));
}

/** UTC to Tallinn local date and time. Seconds are dropped. */
export function toLocal(instant: Instant): { date: LocalDate; time: LocalTime } {
  const wall = wallClock(instant, TALLINN);
  return { date: formatDate(wall), time: new Date(wall).toISOString().slice(11, 16) as LocalTime };
}
