import ICAL from "ical.js";
import { readTime, type FeedTime } from "./zones";

/** Rule steps allowed for one series and for a whole feed. They bound CPU time. */
const MAX_SERIES_STEPS = 50_000;
const MAX_FEED_STEPS = 200_000;
const MAX_INTERVAL = 1000;

const FREQUENCIES = new Set(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);
const PARTS = new Set(["BYDAY", "BYMONTHDAY", "BYMONTH", "BYSETPOS"]);

export interface Rule {
  recur: ICAL.Recur;
  /** Kept apart from `recur`: ical.js would compare a UTC UNTIL with local occurrences. */
  until?: FeedTime;
}

/** Undefined for rules that are valid iCalendar but not supported here. */
export function readRule(property: ICAL.Property): Rule | undefined {
  const value = property.getFirstValue();
  if (!(value instanceof ICAL.Recur)) throw new RangeError("Invalid RRULE");

  const supported =
    FREQUENCIES.has(value.freq) &&
    value.interval <= MAX_INTERVAL &&
    Object.keys(value.parts).every((part) => PARTS.has(part));
  if (!supported) return undefined;

  const { until } = property.toJSON()[3] as { until?: string };
  const recur = value.clone();
  recur.until = null as unknown as ICAL.Time;
  return { recur, until: until === undefined ? undefined : readTime(until) };
}

export class StepLimitError extends Error {}

export interface Budget {
  steps: number;
}

export const newBudget = (): Budget => ({ steps: MAX_FEED_STEPS });

class PastLastYear extends Error {}

/**
 * Wall clock times of the rule's occurrences from `start` up to the end of `lastYear`, in the
 * event's own zone and in order. Throws `StepLimitError` when the series or the feed has used up
 * its steps.
 */
export function* occurrences(
  rule: Rule,
  start: FeedTime,
  lastYear: number,
  budget: Budget,
): Generator<number> {
  const first = new Date(start.wall);
  // Without an UNTIL, a yearly rule that never matches is searched up to the year 20000.
  const recur = rule.recur.clone();
  recur.until = ICAL.Time.fromData({ year: lastYear, month: 12, day: 31, isDate: start.isDate });
  const iterator = new ICAL.RecurIterator({
    rule: recur,
    dtstart: ICAL.Time.fromData({
      year: first.getUTCFullYear(),
      month: first.getUTCMonth() + 1,
      day: first.getUTCDate(),
      hour: first.getUTCHours(),
      minute: first.getUTCMinutes(),
      second: first.getUTCSeconds(),
      isDate: start.isDate,
    }),
  });

  let seriesSteps = MAX_SERIES_STEPS;
  const spend = () => {
    if (--seriesSteps < 0 || --budget.steps < 0) throw new StepLimitError();
  };
  // `next()` retries until a date fits the rule, forever for one that never fits
  // (30 February) and regardless of UNTIL. It checks each candidate here, so this is where to
  // stop it.
  const check = iterator.check_contracting_rules.bind(iterator);
  iterator.check_contracting_rules = () => {
    if (iterator.last.year > lastYear) throw new PastLastYear();
    spend();
    return check();
  };

  for (;;) {
    spend();
    let next: ICAL.Time | null;
    try {
      next = iterator.next();
    } catch (error) {
      if (error instanceof PastLastYear) return;
      throw error;
    }
    if (!next) return;
    // `next` is one object that the iterator keeps changing: read it now.
    yield Date.UTC(next.year, next.month - 1, next.day, next.hour, next.minute, next.second);
  }
}
