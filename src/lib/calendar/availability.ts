/**
 * Free, booked or unknown, from a company's calendars and, for one with units, from what the portal
 * knows of them. Without units one feed is one unit. Never answers free when the data can't support
 * it. All days are Europe/Tallinn days.
 */
import { addDays, toInstant, type LocalDate as ZoneDate } from "@/lib/availability";
import type { ProductType } from "@/lib/db/validation";
import { isLocalDate, type LocalDate } from "@/lib/pricing";
import { isOfType, type SearchType } from "@/lib/search/constants";
import { todayInTallinn } from "@/lib/admin/dates";
import type { Availability } from "./types";

/** A feed not read successfully for longer than this says nothing. */
export const TRUST_MS = 24 * 3600 * 1000;

/** `[start, end)` in UTC epoch ms. */
export interface Busy {
  start: number;
  end: number;
}

/** First and last day, both included. */
export interface DateRange {
  from: LocalDate;
  to: LocalDate;
}

export interface FeedState {
  productType: ProductType | null;
  lastSuccessAt: string | null;
  hasWarnings: boolean;
  /** The days the busy times were read for, `[from, until)`. */
  windowFrom: string | null;
  windowUntil: string | null;
  busy: readonly Busy[];
}

const midnight = (date: LocalDate) => toInstant(date as string as ZoneDate, "00:00");

/** The instants of the days `from` to `to`, both included. */
export function rangeInterval({ from, to }: DateRange): Busy {
  return { start: midnight(from), end: midnight(addDays(to as string as ZoneDate, 1) as string as LocalDate) };
}

export function isTrusted(feed: Pick<FeedState, "lastSuccessAt">, now: Date): boolean {
  return feed.lastSuccessAt !== null && now.getTime() - Date.parse(feed.lastSuccessAt) <= TRUST_MS;
}

/** Whether every asked day is one the feed was read for. */
function covers({ windowFrom, windowUntil }: FeedState, { from, to }: DateRange): boolean {
  return isLocalDate(windowFrom) && isLocalDate(windowUntil) && from >= windowFrom && to < windowUntil;
}

export function feedAvailability(feed: FeedState, range: DateRange, now: Date): Availability {
  if (!isTrusted(feed, now) || !covers(feed, range)) return "unknown";
  const { start, end } = rangeInterval(range);
  if (feed.busy.some((busy) => busy.start < end && busy.end > start)) return "booked";
  return feed.hasWarnings ? "unknown" : "free";
}

/**
 * Free if any unit is free for all the days, booked if every unit is busy on them, otherwise
 * unknown. With a product type, the feeds of that type and those without one count.
 */
export function companyAvailability(
  feeds: readonly FeedState[],
  range: DateRange,
  now: Date,
  type?: SearchType,
): Availability {
  const states = feeds
    .filter((feed) => feed.productType === null || isOfType(feed.productType, type))
    .map((feed) => feedAvailability(feed, range, now));
  return ofUnits(states);
}

/** A company from its units' answers. */
function ofUnits(states: readonly Availability[]): Availability {
  if (states.includes("free")) return "free";
  return states.length > 0 && states.every((state) => state === "booked") ? "booked" : "unknown";
}

export interface UnitState {
  productType: ProductType;
  /** The calendars assigned to the unit. */
  feeds: readonly FeedState[];
  /** What the portal itself knows to occupy it: blocks, bookings and holds. */
  taken: readonly Busy[];
}

/**
 * One unit. Without a calendar the portal knows about it only while the company takes bookings here;
 * with one, the calendar has to be trusted whatever the portal itself knows.
 */
export function unitAvailability(unit: UnitState, range: DateRange, now: Date, bookingOn: boolean): Availability {
  if (unit.feeds.length === 0) {
    if (!bookingOn) return "unknown";
    const { start, end } = rangeInterval(range);
    return unit.taken.some((busy) => busy.start < end && busy.end > start) ? "booked" : "free";
  }
  const states = unit.feeds.map((feed) => feedAvailability({ ...feed, busy: [...feed.busy, ...unit.taken] }, range, now));
  if (states.includes("booked")) return "booked";
  return states.includes("unknown") ? "unknown" : "free";
}

/** What is known of one company. */
export interface CompanyState {
  feeds: readonly FeedState[];
  /** Its active units. Without any, each feed counts as one. */
  units: readonly UnitState[];
  bookingOn: boolean;
}

export function stateAvailability(state: CompanyState, range: DateRange, now: Date, type?: SearchType): Availability {
  if (state.units.length === 0) return companyAvailability(state.feeds, range, now, type);
  return ofUnits(
    state.units
      .filter((unit) => isOfType(unit.productType, type))
      .map((unit) => unitAvailability(unit, range, now, state.bookingOn)),
  );
}

/** The ranking factor: at least one feed can answer for today, whether free or booked. */
export function isAvailabilityKnown(feeds: readonly Omit<FeedState, "busy" | "productType">[], now: Date): boolean {
  const today = todayInTallinn(now);
  return feeds.some(
    (feed) =>
      isTrusted(feed, now) &&
      !feed.hasWarnings &&
      covers({ ...feed, productType: null, busy: [] }, { from: today, to: today }),
  );
}

/** Overlapping and touching times as one, so that nothing about single events is kept. */
export function mergeBusy(intervals: readonly Busy[]): Busy[] {
  const merged: Busy[] = [];
  for (const { start, end } of [...intervals].sort((a, b) => a.start - b.start)) {
    if (end <= start) continue;
    const last = merged.at(-1);
    if (last && start <= last.end) last.end = Math.max(last.end, end);
    else merged.push({ start, end });
  }
  return merged;
}
