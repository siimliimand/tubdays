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
  free: "border-free bg-free",
  booked: "border-taken bg-taken text-muted",
  unknown: "border-dashed border-control text-muted",
};
const BOX = "flex items-center justify-center rounded-lg border tabular-nums";

const MONTHS = t("calendar.months.short").split(" ");

export function AvailabilityWeeks({ days }: { days: Day[] }) {
  const monday = addDays(days[0].date, -((dayOfWeek(days[0].date) + 6) % 7));
  const blank = eachDay(monday, days[0].date);
  return (
    <>
      <ul className="grid max-w-xl grid-cols-7 gap-1.5">
        {eachDay(monday, addDays(monday, 7)).map((date) => (
          <li key={date} aria-hidden="true" className="text-center text-xs text-muted">
            {t(`calendar.weekday.${dayOfWeek(date)}`)}
          </li>
        ))}
        {blank.map((date) => (
          <li key={date} aria-hidden="true" />
        ))}
        {days.map(({ date, value }, index) => {
          const first = index === 0 || date.endsWith("-01");
          const label = `${formatDate(date)}: ${t(`calendar.availability.${value}`)}`;
          return (
            <li key={date} title={label} className={`${BOX} min-h-11 flex-col leading-tight ${CELL[value]}`}>
              {first && (
                <span aria-hidden="true" className="text-xs">
                  {MONTHS[Number(date.slice(5, 7)) - 1]}
                </span>
              )}
              <span aria-hidden="true" className={value === "booked" ? "line-through" : undefined}>
                {Number(date.slice(8))}
              </span>
              <span className="sr-only">{label}</span>
            </li>
          );
        })}
      </ul>
      <ul className="flex flex-wrap gap-3 text-sm">
        {(Object.keys(CELL) as Availability[]).map((value) => (
          <li key={value} className={`${BOX} ${CELL[value]} px-2.5 py-1 ${value === "booked" ? "line-through" : ""}`}>
            {t(`calendar.availability.${value}`)}
          </li>
        ))}
      </ul>
    </>
  );
}
