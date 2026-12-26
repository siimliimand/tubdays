import type { Interval } from "../availability";

/** A busy time from a feed, half-open `[start, end)` in UTC epoch ms. Titles are never kept. */
export interface BusyInterval extends Interval {
  uid: string;
  allDay: boolean;
}

export interface FeedOptions {
  /** Ignore events that have a time of day. */
  allDayOnly?: boolean;
  /** Keep only events whose title contains one of these, ignoring case. */
  includeKeywords?: string[];
  /** Drop events whose title contains one of these, ignoring case. Wins over include. */
  excludeKeywords?: string[];
}

export type WarningCode =
  /** The event could not be read and was skipped. */
  | "INVALID_EVENT"
  /** Part of a recurrence was not expanded, so some occurrences may be missing. */
  | "UNSUPPORTED_RECURRENCE"
  /** Expansion stopped at the occurrence or work limit, so some occurrences may be missing. */
  | "OCCURRENCE_LIMIT"
  /** The time zone is not known; Europe/Tallinn was used. */
  | "UNKNOWN_TIMEZONE";

/** Carries no text from the feed except the UID. */
export interface Warning {
  code: WarningCode;
  uid?: string;
}

export type ParseResult =
  | { ok: true; intervals: BusyInterval[]; warnings: Warning[] }
  | { ok: false; code: "NOT_ICAL" };

export type FetchErrorCode =
  | "INVALID_URL"
  | "TIMEOUT"
  | "TOO_LARGE"
  | `HTTP_${number}`
  | "NETWORK";

export type FetchResult =
  | { ok: true; notModified: true }
  | { ok: true; notModified: false; text: string; etag?: string; lastModified?: string }
  | { ok: false; code: FetchErrorCode };
