import type { Availability } from "@/lib/calendar/types";
import { t } from "@/lib/i18n";

const STYLES: Record<Availability, string> = {
  free: "text-free-ink",
  booked: "text-danger",
  unknown: "text-muted",
};

export function AvailabilityLabel({ value }: { value: Availability }) {
  return <p className={`text-sm font-semibold ${STYLES[value]}`}>{t(`calendar.availability.${value}`)}</p>;
}
