/** The month view of one unit: which Tallinn days the company has blocked and which are otherwise taken. */
import { addDays, asInstant, overlaps, toInstant, type Interval, type LocalDate, type LocalMonth } from "@/lib/availability";

export type DayState = "blocked" | "busy" | "free";

export function parseMonth(value: unknown): LocalMonth | null {
  return typeof value === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value) ? (value as LocalMonth) : null;
}

export function addMonths(month: LocalMonth, months: number): LocalMonth {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 + months, 1)).toISOString().slice(0, 7) as LocalMonth;
}

export const dayInterval = (date: LocalDate): Interval => ({
  start: toInstant(date, "00:00"),
  end: toInstant(addDays(date, 1), "00:00"),
});

export function monthInterval(month: LocalMonth): Interval {
  return {
    start: toInstant(`${month}-01` as LocalDate, "00:00"),
    end: asInstant(toInstant(`${addMonths(month, 1)}-01` as LocalDate, "00:00")),
  };
}

/** `blocked` are the company's own entries; `taken` is everything that occupies the unit. */
export function monthDays(month: LocalMonth, blocked: readonly Interval[], taken: readonly Interval[]) {
  const days: { date: LocalDate; state: DayState }[] = [];
  for (let date = `${month}-01` as LocalDate; date.startsWith(month); date = addDays(date, 1)) {
    const day = dayInterval(date);
    const on = (items: readonly Interval[]) => items.some((item) => overlaps(item, day));
    days.push({ date, state: on(blocked) ? "blocked" : on(taken) ? "busy" : "free" });
  }
  return days;
}
