/**
 * What occupies a company's units. Bookings, holds and blocks are read by `portalOccupancy`, so that
 * everything which asks sees them: `unitOccupancy` and public availability.
 */
import { and, asc, eq, gt, inArray, lt, type SQL } from "drizzle-orm";
import { asInstant, type Instant, type Interval, type OccupancyItem } from "@/lib/availability";
import type { Db } from "@/lib/db/client";
import { block, booking, busyInterval, calendarFeed, company, product, unit } from "@/lib/db/schema";
import type { CompanyUnit } from "./types";

/**
 * What the portal itself knows to occupy the units of the companies that `where` picks from the
 * `company` table, as far as it touches `interval`. Calendar times are not in it. Drop expired holds
 * with `isOccupying`. A completed booking occupies until its blocked time ends.
 */
export async function portalOccupancy(
  db: Db,
  where: SQL,
  interval: Interval,
  now: Instant,
): Promise<OccupancyItem[]> {
  const [blocks, bookings] = await Promise.all([
    db
      .select({ unitId: block.unitId, start: block.start, end: block.end })
      .from(block)
      .innerJoin(unit, eq(unit.id, block.unitId))
      .innerJoin(product, eq(product.id, unit.productId))
      .innerJoin(company, eq(company.id, product.companyId))
      .where(and(where, lt(block.start, interval.end), gt(block.end, interval.start))),
    db
      .select({
        unitId: booking.unitId,
        status: booking.status,
        start: booking.blockStart,
        end: booking.blockEnd,
        expiresAt: booking.expiresAt,
      })
      .from(booking)
      .innerJoin(company, eq(company.id, booking.companyId))
      .where(
        and(
          where,
          inArray(booking.status, ["request", "confirmed", "completed"]),
          lt(booking.blockStart, interval.end),
          gt(booking.blockEnd, interval.start),
        ),
      ),
  ]);

  const booked = bookings.flatMap(({ unitId, status, start, end, expiresAt }): OccupancyItem[] => {
    if (unitId === null || (status === "completed" && end <= now)) return [];
    const item = { unitId, start: asInstant(start), end: asInstant(end) };
    if (status !== "request") return [{ ...item, kind: "booking" }];
    return [{ ...item, kind: "hold", expiresAt: asInstant(expiresAt ?? 0) }];
  });
  return blocks
    .map(({ unitId, start, end }): OccupancyItem => ({ kind: "block", unitId, start: asInstant(start), end: asInstant(end) }))
    .concat(booked);
}

/**
 * The company's units, preferred first, and what of its own entries and of each unit's calendar
 * touches `interval`. Calendar times count however old the last read is: they are the latest known.
 *
 * Pass the units of one product to `freeUnits` and `assignUnit`.
 */
export async function unitOccupancy(
  db: Db,
  companyId: string,
  interval: Interval,
  now: Instant,
): Promise<{ units: CompanyUnit[]; occupancy: OccupancyItem[] }> {
  const [units, own, busy] = await Promise.all([
    db
      .select({
        id: unit.id,
        productId: unit.productId,
        name: unit.name,
        sortOrder: unit.sortOrder,
        unitActive: unit.active,
        productActive: product.active,
      })
      .from(unit)
      .innerJoin(product, eq(product.id, unit.productId))
      .where(eq(product.companyId, companyId))
      .orderBy(asc(unit.sortOrder), asc(unit.id)),
    portalOccupancy(db, eq(company.id, companyId), interval, now),
    db
      .select({ unitId: calendarFeed.unitId, start: busyInterval.start, end: busyInterval.end })
      .from(busyInterval)
      .innerJoin(calendarFeed, eq(calendarFeed.id, busyInterval.feedId))
      .where(
        and(
          eq(calendarFeed.companyId, companyId),
          lt(busyInterval.start, interval.end),
          gt(busyInterval.end, interval.start),
        ),
      ),
  ]);

  const calendar = busy.flatMap(({ unitId, start, end }) =>
    unitId === null ? [] : [{ kind: "block" as const, unitId, start: asInstant(start), end: asInstant(end) }],
  );
  return {
    units: units.map(({ unitActive, productActive, ...rest }) => ({ ...rest, active: unitActive && productActive })),
    occupancy: [...own, ...calendar],
  };
}
