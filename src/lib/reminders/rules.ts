/** When a company is about to lose, or has lost, something on its page. */
import { isTrusted, TRUST_MS } from "@/lib/calendar/availability";
import { addDays, diffDays, PRICE_STALE_DAYS, type LocalDate } from "@/lib/pricing";

export const PRICE_WARNING_DAYS = 150;

/** With this many calendars and none of them read, the fault is ours and not a company's. */
export const OUTAGE_FEEDS = 3;

export interface PriceReminder {
  kind: "price_warning" | "price_hidden";
  /** When the price was last checked or confirmed. */
  date: LocalDate;
  /** The first day it is not shown. */
  hiddenOn: LocalDate;
}

/**
 * What to tell a company about the dates of its prices, on `today` in Europe/Tallinn: the oldest
 * price that is about to be hidden, and the one hidden last. A price that is long gone therefore
 * doesn't keep quiet about the others.
 */
export function priceReminders(dates: readonly LocalDate[], today: LocalDate): PriceReminder[] {
  const sorted = [...dates].sort();
  const age = (date: LocalDate) => diffDays(date, today);
  const warned = sorted.find((date) => age(date) >= PRICE_WARNING_DAYS && age(date) <= PRICE_STALE_DAYS);
  const hidden = sorted.filter((date) => age(date) > PRICE_STALE_DAYS).at(-1);

  const reminder = (kind: PriceReminder["kind"], date: LocalDate) => ({
    kind,
    date,
    hiddenOn: addDays(date, PRICE_STALE_DAYS + 1),
  });
  return [
    ...(warned ? [reminder("price_warning", warned)] : []),
    ...(hidden ? [reminder("price_hidden", hidden)] : []),
  ];
}

export interface WatchedFeed {
  lastSuccessAt: string | null;
  createdAt: string;
}

/**
 * The calendars not read for over 24 hours, counted from their creation when never read. Give it the
 * feeds of all claimed companies: when there are several and none was read, none is reported.
 */
export function failingFeeds<T extends WatchedFeed>(feeds: readonly T[], now: Date): T[] {
  if (feeds.length >= OUTAGE_FEEDS && !feeds.some((feed) => isTrusted(feed, now))) return [];
  return feeds.filter((feed) => now.getTime() - Date.parse(feed.lastSuccessAt ?? feed.createdAt) > TRUST_MS);
}
