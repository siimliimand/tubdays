/**
 * Free, booked or unknown, from the busy times of a company's feeds. One feed is one unit. Never
 * answers free when the data can't support it. All days are Europe/Tallinn days.
 */
import { addDays, toInstant, type LocalDate as ZoneDate } from "@/lib/availability";
import type { ProductType } from "@/lib/db/validation";
import { isLocalDate, type LocalDate } from "@/lib/pricing";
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
  type?: ProductType,
): Availability {
  const states = feeds
    .filter((feed) => !type || feed.productType === null || feed.productType === type)
    .map((feed) => feedAvailability(feed, range, now));
  if (states.includes("free")) return "free";
  return states.length > 0 && states.every((state) => state === "booked") ? "booked" : "unknown";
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
