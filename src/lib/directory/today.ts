import { localDate, type LocalDate } from "@/lib/pricing";

const FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Tallinn",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Estonia. Call it at request time only. */
export function estonianDate(instant = new Date()): LocalDate {
  return localDate(FORMAT.format(instant));
}
