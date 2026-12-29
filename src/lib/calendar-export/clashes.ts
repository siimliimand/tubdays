/** The clashes between confirmed bookings and the companies' own calendars, and what was done about them. */
import { and, asc, eq, gt, inArray, isNotNull, isNull, type SQL } from "drizzle-orm";
import { asInstant, overlaps } from "@/lib/availability";
import type { Db } from "@/lib/db/client";
import { booking, bookingConflict, busyInterval, calendarFeed, company, unit } from "@/lib/db/schema";
import { conflictingBookings } from "./conflicts";

/** For the overlap rule. The queries leave out rows without a unit. */
const occupied = <T extends { unitId: string | null; start: number; end: number }>(row: T) => ({
  ...row,
  unitId: row.unitId!,
  start: asInstant(row.start),
  end: asInstant(row.end),
});

/**
 * Confirmed bookings of claimed companies that overlap their unit's calendar right now, earliest
 * first, each with the calendar events it overlaps. `where` narrows them down to one company.
 */
export async function currentClashes(db: Db, now: Date, where?: SQL) {
  const open = and(
    eq(booking.status, "confirmed"),
    eq(company.status, "claimed"),
    gt(booking.endsAt, now.getTime()),
    isNotNull(booking.unitId),
    where,
  );
  const [rentals, busy] = await Promise.all([
    db
      .select({
        bookingId: booking.id,
        unitId: booking.unitId,
        unitName: unit.name,
        start: booking.startsAt,
        end: booking.endsAt,
        startDate: booking.startDate,
        endDate: booking.endDate,
        companyId: company.id,
        companyName: company.name,
        slug: company.slug,
      })
      .from(booking)
      .innerJoin(company, eq(company.id, booking.companyId))
      .innerJoin(unit, eq(unit.id, booking.unitId))
      .where(open)
      .orderBy(asc(booking.startsAt), asc(booking.id)),
    db
      .select({
        unitId: calendarFeed.unitId,
        calendar: calendarFeed.label,
        start: busyInterval.start,
        end: busyInterval.end,
      })
      .from(busyInterval)
      .innerJoin(calendarFeed, eq(calendarFeed.id, busyInterval.feedId))
      .where(
        inArray(
          calendarFeed.unitId,
          db.select({ id: booking.unitId }).from(booking).innerJoin(company, eq(company.id, booking.companyId)).where(open),
        ),
      )
      .orderBy(asc(busyInterval.start)),
  ]);
  const clashing = new Set(conflictingBookings(rentals.map(occupied), busy.map(occupied), now.getTime()));
  return rentals
    .filter((rental) => clashing.has(rental.bookingId))
    .map((rental) => ({
      ...rental,
      events: busy
        .filter((item) => item.unitId === rental.unitId && overlaps(occupied(rental), occupied(item)))
        .map(({ calendar, start, end }) => ({ calendar, start, end })),
    }));
}

export type Clash = Awaited<ReturnType<typeof currentClashes>>[number];

/** What the dashboard flags: a company's current clashes that the job has seen and nobody has dismissed. */
export async function openClashes(db: Db, companyId: string, now: Date): Promise<Clash[]> {
  const [clashes, flagged] = await Promise.all([
    currentClashes(db, now, eq(booking.companyId, companyId)),
    db
      .select({ bookingId: bookingConflict.bookingId })
      .from(bookingConflict)
      .innerJoin(booking, eq(booking.id, bookingConflict.bookingId))
      .where(and(eq(booking.companyId, companyId), isNull(bookingConflict.dismissedAt))),
  ]);
  const shown = new Set(flagged.map((row) => row.bookingId));
  return clashes.filter((clash) => shown.has(clash.bookingId));
}

/** "This is the same booking": never flagged or emailed again. False for another company's booking. */
export async function dismissClash(db: Db, companyId: string, bookingId: string, now: Date): Promise<boolean> {
  const dismissed = await db
    .update(bookingConflict)
    .set({ dismissedAt: now.toISOString() })
    .where(
      and(
        eq(bookingConflict.bookingId, bookingId),
        inArray(bookingConflict.bookingId, db.select({ id: booking.id }).from(booking).where(eq(booking.companyId, companyId))),
      ),
    )
    .returning({ bookingId: bookingConflict.bookingId });
  return dismissed.length > 0;
}
