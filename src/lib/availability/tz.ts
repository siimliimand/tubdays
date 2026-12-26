import { asInstant, type Instant, type LocalDate, type LocalTime } from "./types";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const format = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Tallinn",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** The Tallinn wall clock at `ms`, encoded as if it were UTC (minute precision). */
function wallClock(ms: number): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of format.formatToParts(ms)) parts[type] = Number(value);
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}

const offsetAt = (ms: number) => wallClock(ms) - Math.floor(ms / MINUTE) * MINUTE;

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
 * Tallinn local date and time to UTC.
 * A time skipped in spring maps to the first instant after the gap.
 * A time repeated in autumn maps to the earlier instant.
 */
export function toInstant(date: LocalDate, time: LocalTime): Instant {
  const wall = parseDate(date) + parseTime(time);
  // There is at most one clock change within a day either side.
  const before = offsetAt(wall - DAY);
  const after = offsetAt(wall + DAY);

  const matches = [wall - before, wall - after].filter((ms) => wallClock(ms) === wall);
  if (matches.length > 0) return asInstant(Math.min(...matches));

  // In the gap: search for the minute where the offset changes.
  let low = wall - after;
  let high = wall - before;
  while (high - low > MINUTE) {
    const middle = low + Math.floor((high - low) / (2 * MINUTE)) * MINUTE;
    if (offsetAt(middle) === before) low = middle;
    else high = middle;
  }
  return asInstant(high);
}

/** UTC to Tallinn local date and time. Seconds are dropped. */
export function toLocal(instant: Instant): { date: LocalDate; time: LocalTime } {
  const wall = wallClock(instant);
  return { date: formatDate(wall), time: new Date(wall).toISOString().slice(11, 16) as LocalTime };
}
