import { toLocal, type Instant } from "@/lib/availability";
import type { LocalDate } from "@/lib/pricing";

/** Today's date in Estonia. */
export function todayInTallinn(now = new Date()): LocalDate {
  return toLocal(now.getTime() as Instant).date as string as LocalDate;
}
