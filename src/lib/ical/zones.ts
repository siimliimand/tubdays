import ICAL from "ical.js";
import { wallToUtc } from "../availability";

const MINUTE = 60_000;

/** A DATE or DATE-TIME value as written in the feed. */
export interface FeedTime {
  /** The wall clock, encoded as if it were UTC. */
  wall: number;
  isDate: boolean;
  /** "UTC", a TZID, or undefined for floating times and dates (read as Europe/Tallinn). */
  zone?: string;
}

const VALUE = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(Z)?)?$/;

/** Reads a jCal date or date-time string. Throws on anything that is not a real date and time. */
export function readTime(value: unknown, tzid?: string): FeedTime {
  const match = typeof value === "string" ? VALUE.exec(value) : null;
  if (!match) throw new RangeError("Invalid date");
  const [, year, month, day, hour = "0", minute = "0", second = "0", utc] = match;
  const date = Date.UTC(+year, +month - 1, +day);
  // Date.UTC rolls impossible dates over, so compare the result back.
  if (+year < 1000 || !new Date(date).toISOString().startsWith(`${year}-${month}-${day}`)) {
    throw new RangeError("Invalid date");
  }
  if (+hour > 23 || +minute > 59 || +second > 60) throw new RangeError("Invalid time");

  const isDate = match[4] === undefined;
  return {
    wall: date + (+hour * 3600 + +minute * 60 + +second) * 1000,
    isDate,
    zone: isDate ? undefined : utc ? "UTC" : tzid,
  };
}

/** Converts a wall clock in a feed zone to UTC epoch ms. */
export type ToUtc = (wall: number, zone: string | undefined) => number;

function fromIana(wall: number, timeZone?: string): number {
  const rest = ((wall % MINUTE) + MINUTE) % MINUTE;
  return wallToUtc(wall - rest, timeZone) + rest;
}

/** Builds zones from the feed's VTIMEZONE blocks (unfolded lines, without BEGIN/END). */
function feedZones(blocks: string[][]): Map<string, ICAL.Timezone> {
  const zones = new Map<string, ICAL.Timezone>();
  for (const lines of blocks) {
    // ical.js can loop forever on a rule that never matches. Real zone rules are all yearly, and
    // yearly rules are bounded, so any other zone definition is left to `Intl`.
    if (lines.some((line) => /^RRULE[;:]/i.test(line) && !/FREQ=YEARLY/i.test(line))) continue;
    try {
      const text = ["BEGIN:VTIMEZONE", ...lines, "END:VTIMEZONE"].join("\r\n");
      const zone = new ICAL.Timezone(new ICAL.Component(ICAL.parse(text)));
      if (zone.tzid) zones.set(zone.tzid, zone);
    } catch {
      // A broken definition: fall back to `Intl` for this TZID.
    }
  }
  return zones;
}

function offsetSeconds(zone: ICAL.Timezone, wall: number): number {
  const date = new Date(wall);
  return zone.utcOffset(
    ICAL.Time.fromData({
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      isDate: false,
    }),
  );
}

/** `onUnknown` is called for a TZID that neither the feed nor `Intl` defines. */
export function createToUtc(vtimezones: string[][], onUnknown: (tzid: string) => void): ToUtc {
  const zones = feedZones(vtimezones);

  return (wall, zone) => {
    if (zone === "UTC") return wall;
    if (zone === undefined) return fromIana(wall);

    const defined = zones.get(zone);
    if (defined) {
      try {
        return wall - offsetSeconds(defined, wall) * 1000;
      } catch {
        zones.delete(zone);
      }
    }
    try {
      return fromIana(wall, zone);
    } catch {
      onUnknown(zone);
      return fromIana(wall);
    }
  };
}
