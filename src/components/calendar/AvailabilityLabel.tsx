import type { Availability } from "@/lib/calendar/types";
import { t } from "@/lib/i18n";

const STYLES: Record<Availability, string> = {
  free: "text-green-700 dark:text-green-400",
  booked: "text-red-700 dark:text-red-400",
  unknown: "text-zinc-600 dark:text-zinc-400",
};

export function AvailabilityLabel({ value }: { value: Availability }) {
  return <p className={`text-sm font-medium ${STYLES[value]}`}>{t(`calendar.availability.${value}`)}</p>;
}
