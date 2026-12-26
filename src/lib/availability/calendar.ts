import { blockedInterval } from "./intervals";
import { addDays } from "./tz";
import type { CalendarDay, DayStatus, Instant, LocalDate, LocalMonth, OccupancyItem, Product, Unit } from "./types";
import { freeUnits } from "./units";

/**
 * Status of each day in a month, judged by a 1-day rental starting that day.
 * `hasSource` is false when the company has neither a connected calendar nor the booking system.
 */
export function calendarMonth(
  product: Product,
  units: readonly Unit[],
  occupancy: readonly OccupancyItem[],
  month: LocalMonth,
  now: Instant,
  hasSource: boolean,
): CalendarDay[] {
  const activeCount = units.filter((unit) => unit.active).length;

  const statusOf = (date: LocalDate): DayStatus => {
    if (!hasSource) return "unknown";
    const blocked = blockedInterval(product, date, addDays(date, 1));
    const freeCount = freeUnits(units, blocked, occupancy, now).length;
    if (freeCount === 0) return "booked";
    return freeCount < activeCount ? "partial" : "free";
  };

  const days: CalendarDay[] = [];
  for (let date = `${month}-01` as LocalDate; date.startsWith(month); date = addDays(date, 1)) {
    days.push({ date, status: statusOf(date) });
  }
  return days;
}
