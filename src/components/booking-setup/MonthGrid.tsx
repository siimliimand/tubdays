/** Weeks from Monday to Sunday. Tapping a day that is not past fills the form with it. */
import Link from "next/link";
import type { DayState } from "@/lib/booking-setup/month";
import { formatDate } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import { addDays, dayOfWeek, eachDay } from "@/lib/pricing/dates";
import type { LocalDate } from "@/lib/pricing/types";

/** Not colour alone: a blocked day is struck through, a busy one dotted. */
const CELL: Record<DayState, string> = {
  free: "border-zinc-300 dark:border-zinc-700",
  blocked: "border-red-600 bg-red-600/15 line-through",
  busy: "border-dotted border-amber-600 bg-amber-500/20",
};
const BOX = "flex min-h-11 items-center justify-center rounded border text-sm tabular-nums";

export function MonthGrid({
  days,
  today,
  selected,
  href,
}: {
  days: readonly { date: string; state: DayState }[];
  today: LocalDate;
  selected: string;
  href: (date: string) => string;
}) {
  const first = days[0].date as LocalDate;
  const monday = addDays(first, -((dayOfWeek(first) + 6) % 7));
  return (
    <div className="flex flex-col gap-2">
      <ul className="grid grid-cols-7 gap-1">
        {eachDay(monday, addDays(monday, 7)).map((date) => (
          <li key={date} aria-hidden="true" className="text-center text-xs text-zinc-500">
            {t(`calendar.weekday.${dayOfWeek(date)}`)}
          </li>
        ))}
        {eachDay(monday, first).map((date) => (
          <li key={date} aria-hidden="true" />
        ))}
        {days.map(({ date, state }) => {
          const label = `${formatDate(date as LocalDate)}: ${t(`setup.day.${state}`)}`;
          const cell = `${BOX} ${CELL[state]} ${date === selected ? "ring-2 ring-foreground" : ""}`;
          return (
            <li key={date} title={label}>
              {date < today ? (
                <span className={`${cell} opacity-50`}>
                  <span aria-hidden="true">{Number(date.slice(8))}</span>
                  <span className="sr-only">{label}</span>
                </span>
              ) : (
                <Link href={href(date)} prefetch={false} aria-label={label} className={cell}>
                  {Number(date.slice(8))}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <ul className="flex flex-wrap gap-3">
        {(Object.keys(CELL) as DayState[]).map((state) => (
          <li key={state} className={`${BOX} ${CELL[state]} px-2`}>
            {t(`setup.day.${state}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
