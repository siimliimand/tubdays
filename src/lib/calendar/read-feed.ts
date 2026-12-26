/** One read of a calendar link: fetch, check that it is a calendar, keep only the busy times. */
import { addDays as addZoneDays, toInstant, type LocalDate as ZoneDate } from "@/lib/availability";
import { todayInTallinn } from "@/lib/admin/dates";
import { fetchFeed, parseBusyIntervals, type FetchErrorCode, type FetchFeedOptions } from "@/lib/ical";
import { mergeBusy, type Busy } from "./availability";
import type { FeedSettings } from "./forms";

/** How far ahead a calendar is read. */
export const WINDOW_DAYS = 365;

export type ReadErrorCode = FetchErrorCode | "NOT_ICAL" | "UNREADABLE";

export type FeedRead =
  | { ok: false; code: ReadErrorCode }
  | { ok: true; notModified: true }
  | {
      ok: true;
      notModified: false;
      busy: Busy[];
      hasWarnings: boolean;
      windowFrom: string;
      windowUntil: string;
      etag: string | null;
      lastModified: string | null;
    };

export type Send = FetchFeedOptions["fetch"];

export async function readFeed(
  url: string,
  filters: Pick<FeedSettings, "allDayOnly" | "includeKeywords" | "excludeKeywords">,
  now: Date,
  {
    etag,
    lastModified,
    fetch,
    onFetched,
  }: { etag?: string | null; lastModified?: string | null; fetch?: Send; onFetched?: () => void } = {},
): Promise<FeedRead> {
  const fetched = await fetchFeed(url, {
    etag: etag ?? undefined,
    lastModified: lastModified ?? undefined,
    fetch,
  });
  onFetched?.();
  if (!fetched.ok) return { ok: false, code: fetched.code };
  if (fetched.notModified) return { ok: true, notModified: true };

  const from = todayInTallinn(now) as string as ZoneDate;
  const until = addZoneDays(from, WINDOW_DAYS);
  const { allDayOnly, includeKeywords, excludeKeywords } = filters;
  const parsed = parseBusyIntervals(fetched.text, {
    from: toInstant(from, "00:00"),
    to: toInstant(until, "00:00"),
    options: { allDayOnly, includeKeywords, excludeKeywords },
  });
  if (!parsed.ok) return { ok: false, code: parsed.code };
  return {
    ok: true,
    notModified: false,
    busy: mergeBusy(parsed.intervals),
    hasWarnings: parsed.warnings.length > 0,
    windowFrom: from,
    windowUntil: until,
    etag: fetched.etag ?? null,
    lastModified: fetched.lastModified ?? null,
  };
}
