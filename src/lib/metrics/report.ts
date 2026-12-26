/** Turns daily counters into the weekly gate report. */
import type { Availability } from "../calendar/types";
import type { LocalDate } from "../pricing/types";
import { SEARCH_DIMENSIONS, type SearchDimension } from "./body";
import { reportWeeks, weekStart } from "./days";

/** Below this many shown results a click rate says little. */
export const INDICATIVE_BELOW = 100;

export const COMPANY_DIMENSIONS = ["listed", "claimed", "confirmed_prices", "calendar_working"] as const;
export type CompanyDimension = (typeof COMPANY_DIMENSIONS)[number];

export interface MetricRow {
  day: LocalDate;
  metric: string;
  dimension: string;
  count: number;
}

export interface Clicks {
  shown: number;
  clicks: number;
}

export interface Week {
  /** Monday. */
  start: LocalDate;
  searches: Record<SearchDimension, number>;
  availability: Record<Availability, Clicks>;
  /** The latest snapshot of the week; undefined when the job did not run in it. */
  companies?: Record<CompanyDimension, number>;
}

export interface Report {
  /** Newest first. */
  weeks: Week[];
  /** Sums of all the weeks. */
  total: Pick<Week, "searches" | "availability">;
}

const zeroSearches = () => Object.fromEntries(SEARCH_DIMENSIONS.map((d) => [d, 0])) as Week["searches"];
const zeroAvailability = (): Week["availability"] => ({
  free: { shown: 0, clicks: 0 },
  booked: { shown: 0, clicks: 0 },
  unknown: { shown: 0, clicks: 0 },
});

export function clickRate({ shown, clicks }: Clicks): { percent: number; indicative: boolean } {
  return { percent: shown ? (clicks / shown) * 100 : 0, indicative: shown < INDICATIVE_BELOW };
}

function add(target: Pick<Week, "searches" | "availability">, { metric, dimension, count }: MetricRow) {
  if (metric === "search" && Object.hasOwn(target.searches, dimension)) {
    target.searches[dimension as SearchDimension] += count;
  } else if (Object.hasOwn(target.availability, dimension)) {
    const clicks = target.availability[dimension as Availability];
    if (metric === "result_shown") clicks.shown += count;
    if (metric === "result_click") clicks.clicks += count;
  }
}

/** Rows outside the reported weeks are left out, and so are names this version does not know. */
export function buildReport(rows: readonly MetricRow[], today: LocalDate): Report {
  const weeks: Week[] = reportWeeks(today).map((start) => ({
    start,
    searches: zeroSearches(),
    availability: zeroAvailability(),
  }));
  const byStart = new Map(weeks.map((week) => [week.start, week]));
  const total = { searches: zeroSearches(), availability: zeroAvailability() };
  const snapshotDays = new Map<LocalDate, LocalDate>();

  // Oldest first, so that the last snapshot seen of a week is its latest.
  for (const row of [...rows].sort((a, b) => a.day.localeCompare(b.day))) {
    const week = byStart.get(weekStart(row.day));
    if (!week) continue;
    if (row.metric !== "companies") {
      add(week, row);
      add(total, row);
      continue;
    }
    if (!COMPANY_DIMENSIONS.includes(row.dimension as CompanyDimension)) continue;
    if (snapshotDays.get(week.start) !== row.day) {
      snapshotDays.set(week.start, row.day);
      week.companies = Object.fromEntries(COMPANY_DIMENSIONS.map((d) => [d, 0])) as Week["companies"];
    }
    week.companies![row.dimension as CompanyDimension] = row.count;
  }
  return { weeks, total };
}
