/**
 * What occupies a company's units. `add-booking-requests` adds bookings and holds here, so that
 * everything which asks sees them.
 */
import { and, asc, eq, gt, lt } from "drizzle-orm";
import { asInstant, type Instant, type Interval, type OccupancyItem } from "@/lib/availability";
import type { Db } from "@/lib/db/client";
import { block, busyInterval, calendarFeed, product, unit } from "@/lib/db/schema";
import type { CompanyUnit } from "./types";

/**
 * The company's units, preferred first, and what of the blocks and of each unit's calendar touches
 * `interval`. Calendar times count however old the last read is: they are the latest known.
 *
 * Pass the units of one product to `freeUnits` and `assignUnit`.
 */
export async function unitOccupancy(
  db: Db,
  companyId: string,
  interval: Interval,
  // Holds expire; blocks and calendar times don't.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  now: Instant,
): Promise<{ units: CompanyUnit[]; occupancy: OccupancyItem[] }> {
  const own = eq(product.companyId, companyId);
  const [units, blocks, busy] = await Promise.all([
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
      .where(own)
      .orderBy(asc(unit.sortOrder), asc(unit.id)),
    db
      .select({ unitId: block.unitId, start: block.start, end: block.end })
      .from(block)
      .innerJoin(unit, eq(unit.id, block.unitId))
      .innerJoin(product, eq(product.id, unit.productId))
      .where(and(own, lt(block.start, interval.end), gt(block.end, interval.start))),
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

  return {
    units: units.map(({ unitActive, productActive, ...rest }) => ({ ...rest, active: unitActive && productActive })),
    occupancy: [...blocks, ...busy].flatMap(({ unitId, start, end }) =>
      unitId === null ? [] : [{ kind: "block" as const, unitId, start: asInstant(start), end: asInstant(end) }],
    ),
  };
}
