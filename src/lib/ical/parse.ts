/**
 * Turns an ICS document into busy intervals. Nothing here logs, and titles are only used for the
 * keyword filters.
 */
import ICAL from "ical.js";
import { asInstant } from "../availability";
import { newBudget, occurrences, readRule, StepLimitError, type Rule } from "./recurrence";
import { splitCalendar } from "./split";
import type { BusyInterval, FeedOptions, ParseResult, Warning, WarningCode } from "./types";
import { isPortalUid } from "./uid";
import { createToUtc, readTime, type FeedTime, type ToUtc } from "./zones";

export const MAX_OCCURRENCES = 5000;

const DAY = 24 * 3600 * 1000;

interface FeedEvent {
  uid: string;
  start: FeedTime;
  end?: FeedTime;
  /** Days are calendar days; seconds are elapsed time. */
  duration?: { days: number; seconds: number };
  /** Null for a rule that is not supported. */
  rule?: Rule | null;
  exdates: FeedTime[];
  recurrenceId?: FeedTime;
  /** RDATE or RANGE=THISANDFUTURE, which are not expanded. */
  partlySupported: boolean;
  ignored: boolean;
  summary: string;
}

const tzidOf = (property: ICAL.Property) =>
  (property.getParameter("tzid") as string | undefined) || undefined;

const timesOf = (property: ICAL.Property) =>
  property
    .toJSON()
    .slice(3)
    .map((value: unknown) => readTime(value, tzidOf(property)));

function readDuration(property: ICAL.Property): { days: number; seconds: number } {
  const value = ICAL.Duration.fromString(String(property.toJSON()[3]));
  if (value.isNegative) throw new RangeError("Negative DURATION");
  return {
    days: value.weeks * 7 + value.days,
    seconds: value.hours * 3600 + value.minutes * 60 + value.seconds,
  };
}

/** Throws when the event cannot be read. */
function readEvent(lines: string[], index: number): FeedEvent {
  const text = ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");
  const component = new ICAL.Component(ICAL.parse(text));
  const first = (name: string) => component.getFirstProperty(name);
  const textOf = (name: string) => String(first(name)?.getFirstValue() ?? "");
  const timeOf = (name: string) => {
    const property = first(name);
    return property ? timesOf(property)[0] : undefined;
  };

  const start = timeOf("dtstart");
  if (!start) throw new RangeError("Missing DTSTART");
  const duration = first("duration");
  const rrule = first("rrule");
  const recurrenceId = first("recurrence-id");

  return {
    uid: textOf("uid") || `no-uid-${index}`,
    start,
    end: timeOf("dtend"),
    duration: duration ? readDuration(duration) : undefined,
    rule: rrule && !recurrenceId ? (readRule(rrule) ?? null) : undefined,
    exdates: component.getAllProperties("exdate").flatMap(timesOf),
    recurrenceId: recurrenceId ? timesOf(recurrenceId)[0] : undefined,
    partlySupported:
      first("rdate") !== null || recurrenceId?.getParameter("range") !== undefined,
    ignored:
      isPortalUid(textOf("uid")) ||
      textOf("status").toUpperCase() === "CANCELLED" ||
      textOf("transp").toUpperCase() === "TRANSPARENT",
    summary: textOf("summary"),
  };
}

const fold = (text: string) => text.normalize("NFC").toLowerCase();

function eventFilter({ allDayOnly, includeKeywords, excludeKeywords }: FeedOptions) {
  const include = (includeKeywords ?? []).map(fold).filter(Boolean);
  const exclude = (excludeKeywords ?? []).map(fold).filter(Boolean);

  return (event: FeedEvent) => {
    if (event.ignored || (allDayOnly && !event.start.isDate)) return false;
    const summary = fold(event.summary);
    if (exclude.some((word) => summary.includes(word))) return false;
    return include.length === 0 || include.some((word) => summary.includes(word));
  };
}

/**
 * How an occurrence starting at a given wall clock ends. Undefined for an event without a length;
 * throws when it ends before it starts.
 */
function lengthOf(event: FeedEvent, toUtc: ToUtc): ((wall: number) => number) | undefined {
  const { start, end, duration } = event;

  if (start.isDate) {
    let days = 1;
    if (end) {
      if (end.wall < start.wall) throw new RangeError("DTEND before DTSTART");
      days = Math.ceil((end.wall - start.wall) / DAY);
    } else if (duration) {
      days = duration.days + Math.ceil(duration.seconds / 86_400);
    }
    // Some calendars write a one-day event with DTEND equal to DTSTART.
    return (wall) => toUtc(wall + Math.max(1, days) * DAY, undefined);
  }

  if (end) {
    const elapsed = toUtc(end.wall, end.zone) - toUtc(start.wall, start.zone);
    if (elapsed < 0) throw new RangeError("DTEND before DTSTART");
    return elapsed === 0 ? undefined : (wall) => toUtc(wall, start.zone) + elapsed;
  }

  if (!duration || (duration.days === 0 && duration.seconds === 0)) return undefined;
  return (wall) => toUtc(wall + duration.days * DAY, start.zone) + duration.seconds * 1000;
}

/** How EXDATE and RECURRENCE-ID values are matched against occurrences: by instant or by date. */
const exclusionKey = (time: FeedTime, toUtc: ToUtc) =>
  time.isDate ? `date:${time.wall}` : `at:${toUtc(time.wall, time.zone)}`;

const startOfDay = (wall: number) => Math.floor(wall / DAY) * DAY;

/**
 * Busy intervals of every event occurrence that overlaps `[from, to)`, sorted by start.
 * `from` and `to` are UTC epoch ms.
 */
export function parseBusyIntervals(
  icsText: string,
  { from, to, options = {} }: { from: number; to: number; options?: FeedOptions },
): ParseResult {
  if (!Number.isFinite(from) || !Number.isFinite(to)) throw new RangeError("Invalid window");

  const calendar = splitCalendar(icsText);
  if (!calendar) return { ok: false, code: "NOT_ICAL" };

  const warnings: Warning[] = calendar.brokenEvents.map((uid) => ({ code: "INVALID_EVENT", uid }));
  const warn = (code: WarningCode, uid?: string) => warnings.push({ code, uid });

  const unknownZones = new Set<string>();
  const toUtc = createToUtc(calendar.timezones, (tzid) => {
    if (unknownZones.has(tzid)) return;
    unknownZones.add(tzid);
    warn("UNKNOWN_TIMEZONE");
  });

  const events: FeedEvent[] = [];
  calendar.events.forEach(({ lines, uid }, index) => {
    try {
      events.push(readEvent(lines, index));
    } catch {
      warn("INVALID_EVENT", uid);
    }
  });

  // A changed or cancelled instance replaces its occurrence, whether or not it is kept itself.
  const overridden = new Map<string, Set<string>>();
  for (const { uid, recurrenceId } of events) {
    if (!recurrenceId) continue;
    const keys = overridden.get(uid) ?? new Set<string>();
    keys.add(exclusionKey(recurrenceId, toUtc));
    overridden.set(uid, keys);
  }

  const intervals: BusyInterval[] = [];
  const budget = newBudget();
  let recurring = 0;
  let capped = false;
  const isWanted = eventFilter(options);

  const overlaps = (start: number, end: number) => start < to && end > from;
  const add = (event: FeedEvent, start: number, end: number) =>
    intervals.push({
      uid: event.uid,
      start: asInstant(start),
      end: asInstant(end),
      allDay: event.start.isDate,
    });

  function addSeries(event: FeedEvent, rule: Rule, endOf: (wall: number) => number) {
    const { uid, start, exdates } = event;
    const { until } = rule;
    const untilDay = until && (until.isDate || start.isDate) ? startOfDay(until.wall) : undefined;
    const untilInstant =
      until && untilDay === undefined ? toUtc(until.wall, until.zone ?? start.zone) : undefined;

    // Skip series that are wholly outside the window without walking through them.
    if (toUtc(start.wall, start.zone) >= to) return;
    if (until && endOf(until.wall + DAY) <= from) return;

    const excluded = new Set(exdates.map((time) => exclusionKey(time, toUtc)));
    overridden.get(uid)?.forEach((key) => excluded.add(key));

    // A year to spare: the event's zone may be ahead of UTC.
    const lastYear = new Date(to).getUTCFullYear() + 1;
    let found = false;
    const take = (wall: number): boolean => {
      const at = toUtc(wall, start.zone);
      if (at >= to) return false;
      if (untilDay !== undefined && startOfDay(wall) > untilDay) return false;
      if (untilInstant !== undefined && at > untilInstant) return false;
      if (excluded.has(`at:${at}`) || excluded.has(`date:${startOfDay(wall)}`)) return true;

      const end = endOf(wall);
      if (!overlaps(at, end)) return true;
      if (recurring >= MAX_OCCURRENCES) {
        capped = true;
        warn("OCCURRENCE_LIMIT", uid);
        return false;
      }
      recurring++;
      add(event, at, end);
      return true;
    };

    try {
      for (const wall of occurrences(rule, start, lastYear, budget)) {
        found = true;
        if (!take(wall)) return;
      }
    } catch (error) {
      warn(error instanceof StepLimitError ? "OCCURRENCE_LIMIT" : "UNSUPPORTED_RECURRENCE", uid);
      // DTSTART is busy even when the rule cannot be followed.
      if (!found) take(start.wall);
    }
  }

  for (const event of events) {
    if (!isWanted(event)) continue;
    try {
      const endOf = lengthOf(event, toUtc);
      if (!endOf) continue;
      if (event.partlySupported) warn("UNSUPPORTED_RECURRENCE", event.uid);

      if (event.rule) {
        if (!capped) addSeries(event, event.rule, endOf);
        continue;
      }
      if (event.rule === null) warn("UNSUPPORTED_RECURRENCE", event.uid);
      const start = toUtc(event.start.wall, event.start.zone);
      const end = endOf(event.start.wall);
      if (overlaps(start, end)) add(event, start, end);
    } catch {
      warn("INVALID_EVENT", event.uid);
    }
  }

  intervals.sort((a, b) => a.start - b.start || a.end - b.end || a.uid.localeCompare(b.uid));
  return { ok: true, intervals, warnings };
}
