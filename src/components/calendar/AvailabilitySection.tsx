/** The availability section of a company page. Read at request time, outside the directory cache. */
import { connection } from "next/server";
import { isTrusted, stateAvailability } from "@/lib/calendar/availability";
import { calendarStates } from "@/lib/calendar/queries";
import { createDb } from "@/lib/db/client";
import { formatDate, message } from "@/lib/directory/format";
import { estonianDate } from "@/lib/directory/today";
import { getBinding } from "@/lib/env";
import { addDays, eachDay } from "@/lib/pricing/dates";
import { AvailabilityWeeks } from "./AvailabilityWeeks";

export const WEEKS_SHOWN = 6;

const time = new Intl.DateTimeFormat("et-EE", { timeZone: "Europe/Tallinn", hour: "2-digit", minute: "2-digit" });

export async function AvailabilitySection({ slug }: { slug: string }) {
  await connection();
  const now = new Date();
  const today = estonianDate(now);
  const end = addDays(today, WEEKS_SHOWN * 7);
  const range = { from: today, to: addDays(end, -1) };
  const state = (await calendarStates(createDb(getBinding("DB")), range, now, slug)).get(slug) ?? {
    feeds: [],
    units: [],
    bookingOn: false,
  };
  // With units only the calendars assigned to one count.
  const feeds = state.units.length ? state.units.flatMap((unit) => unit.feeds) : state.feeds;

  const days = eachDay(today, end).map((date) => ({
    date,
    value: stateAvailability(state, { from: date, to: date }, now),
  }));
  // The oldest read that the days rest on; with none to trust, the latest there was.
  const reads = feeds.flatMap((feed) => feed.lastSuccessAt ?? []).sort();
  const lastRead = feeds.filter((feed) => isTrusted(feed, now)).flatMap((feed) => feed.lastSuccessAt ?? []).sort()[0]
    ?? reads.at(-1);

  return (
    <section aria-labelledby="availability" className="flex flex-col gap-2">
      <h2 id="availability" className="text-xl font-semibold">
        {message("calendar.section.heading")}
      </h2>
      {days.every((day) => day.value === "unknown") ? (
        <p>{message("calendar.availability.unknown")}</p>
      ) : (
        <AvailabilityWeeks days={days} />
      )}
      {(feeds.length > 0 || state.bookingOn) && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {lastRead &&
            `${message("calendar.section.lastRead", {
              time: `${formatDate(estonianDate(new Date(lastRead)))} ${time.format(new Date(lastRead))}`,
            })} `}
          {message("calendar.section.confirm")}
        </p>
      )}
    </section>
  );
}
