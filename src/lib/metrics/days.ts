/** Counters are kept per day in Europe/Tallinn and read per week, Monday to Sunday. */
import { addDays, dayOfWeek } from "../pricing/dates";
import type { LocalDate } from "../pricing/types";

export { estonianDate as metricDay } from "../directory/today";

export const REPORT_WEEKS = 12;

/** The Monday of the week `day` is in. */
export function weekStart(day: LocalDate): LocalDate {
  return addDays(day, -((dayOfWeek(day) + 6) % 7));
}

/** The Mondays of the last weeks, newest first; the first is the running week of `today`. */
export function reportWeeks(today: LocalDate, weeks = REPORT_WEEKS): LocalDate[] {
  const current = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => addDays(current, -7 * i));
}
