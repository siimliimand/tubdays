import { dayOfWeek } from "./dates";
import { isEstonianHoliday } from "./holidays-ee";
import type { DayClass, LocalDate, Weekday } from "./types";

/** Friday, Saturday and Sunday. */
export const DEFAULT_WEEKEND_DAYS: readonly Weekday[] = [5, 6, 0];

/** `holiday` wins over `weekend`, which wins over `weekday`. */
export function classifyDay(date: LocalDate, weekendDays: readonly Weekday[] = DEFAULT_WEEKEND_DAYS): DayClass {
  if (isEstonianHoliday(date)) return "holiday";
  return weekendDays.includes(dayOfWeek(date)) ? "weekend" : "weekday";
}
