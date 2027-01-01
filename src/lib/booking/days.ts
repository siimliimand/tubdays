import { addDays } from "@/lib/pricing/dates";
import type { LocalDate } from "@/lib/pricing/types";
import type { SearchQuery } from "@/lib/search/params";

/**
 * The days of a search as the booking form has them. A search names the last rental day, a booking the day
 * after it, when the tub goes back. Mixing them up would show two prices for the same days.
 */
export function bookingDays({ date, until }: Pick<SearchQuery, "date" | "until">) {
  return date && { startDate: date, endDate: addDays(until ?? date, 1) as LocalDate };
}
