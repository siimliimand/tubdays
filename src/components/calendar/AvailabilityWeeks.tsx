/** Weeks from Monday to Sunday with one mark per day. The page shows only free, booked or unknown. */
import type { Availability } from "@/lib/calendar/types";
import { formatDate } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import { dayOfWeek, eachDay, addDays } from "@/lib/pricing/dates";
import type { LocalDate } from "@/lib/pricing/types";

export interface Day {
  date: LocalDate;
  value: Availability;
}

/** Not colour alone: a booked day is struck through, an unknown one dashed. */
const CELL: Record<Availability, string> = {
  free: "border-free-ink bg-free",
  booked: "border-danger bg-taken line-through",
  unknown: "border-dashed border-control text-muted",
};
const BOX = "rounded-lg border px-1 py-1 text-center text-sm tabular-nums";

export function AvailabilityWeeks({ days }: { days: Day[] }) {
  const monday = addDays(days[0].date, -((dayOfWeek(days[0].date) + 6) % 7));
  const blank = eachDay(monday, days[0].date);
  return (
    <>
      <ul className="grid max-w-md grid-cols-7 gap-1">
        {eachDay(monday, addDays(monday, 7)).map((date) => (
          <li key={date} aria-hidden="true" className="text-center text-xs text-muted">
            {t(`calendar.weekday.${dayOfWeek(date)}`)}
          </li>
        ))}
        {blank.map((date) => (
          <li key={date} aria-hidden="true" />
        ))}
        {days.map(({ date, value }) => {
          const label = `${formatDate(date)}: ${t(`calendar.availability.${value}`)}`;
          return (
            <li key={date} title={label} className={`${BOX} ${CELL[value]}`}>
              <span aria-hidden="true">{`${Number(date.slice(8))}.${date.slice(5, 7)}`}</span>
              <span className="sr-only">{label}</span>
            </li>
          );
        })}
      </ul>
      <ul className="flex flex-wrap gap-3 text-sm">
        {(Object.keys(CELL) as Availability[]).map((value) => (
          <li key={value} className={`${BOX} ${CELL[value]} px-2`}>
            {t(`calendar.availability.${value}`)}
          </li>
        ))}
      </ul>
    </>
  );
}
