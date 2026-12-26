/** Which month the statistics job reports, in Europe/Tallinn. */
import { addDays, toInstant, type LocalDate } from "@/lib/availability";
import { todayInTallinn } from "@/lib/admin/dates";

/** A send that failed is tried again every day up to this day of the month. */
export const LAST_SENDING_DAY = 7;

export interface ReportPeriod {
  /** `YYYY-MM`. */
  month: string;
  /** The first instant of the month and of the next one, as stored timestamps. */
  from: string;
  to: string;
}

const midnight = (date: LocalDate) => new Date(toInstant(date, "00:00")).toISOString();

/** The previous month on the first seven days of a month, `null` on the others. */
export function reportPeriod(now: Date): ReportPeriod | null {
  const today = todayInTallinn(now);
  if (Number(today.slice(8)) > LAST_SENDING_DAY) return null;
  const thisMonth = `${today.slice(0, 7)}-01` as LocalDate;
  const month = addDays(thisMonth, -1).slice(0, 7);
  return { month, from: midnight(`${month}-01` as LocalDate), to: midnight(thisMonth) };
}
