/**
 * Every change of a booking's status, each one conditional `UPDATE`: the statement itself checks that
 * the change is still allowed and that the unit is free, so two requests at once cannot both pass.
 * The conditions repeat `nextStatus` (`status.ts`) and `canInsert` (`@/lib/availability`).
 */
import { and, eq, gt, lt, lte, ne, notExists, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { Db } from "../db/client";
import { block, booking, busyInterval, calendarFeed } from "../db/schema";
import type { BookingAction } from "./status";
import type { BookingStatus } from "./types";

export type BookingRow = typeof booking.$inferSelect;
type Span = Pick<BookingRow, "id" | "blockStart" | "blockEnd">;

/** No other booking or live request has the unit at that time. */
function noBooking(db: Db, unitId: string, { id, blockStart, blockEnd }: Span, now: number): SQL {
  const other = alias(booking, "other");
  return notExists(
    db
      .select({ found: sql`1` })
      .from(other)
      .where(
        and(
          eq(other.unitId, unitId),
          ne(other.id, id),
          lt(other.blockStart, blockEnd),
          gt(other.blockEnd, blockStart),
          or(
            eq(other.status, "confirmed"),
            and(eq(other.status, "request"), gt(other.expiresAt, now)),
            and(eq(other.status, "completed"), gt(other.blockEnd, now)),
          ),
        ),
      ),
  );
}

/** Neither a block of the company's nor a busy time of the unit's calendar is there. */
function noBlockOrBusy(db: Db, unitId: string, { blockStart, blockEnd }: Span): SQL {
  return and(
    notExists(
      db
        .select({ found: sql`1` })
        .from(block)
        .where(and(eq(block.unitId, unitId), lt(block.start, blockEnd), gt(block.end, blockStart))),
    ),
    notExists(
      db
        .select({ found: sql`1` })
        .from(busyInterval)
        .innerJoin(calendarFeed, eq(calendarFeed.id, busyInterval.feedId))
        .where(
          and(eq(calendarFeed.unitId, unitId), lt(busyInterval.start, blockEnd), gt(busyInterval.end, blockStart)),
        ),
    ),
  )!;
}

export interface Taking {
  /** `request` for a customer who confirmed the email, `confirmed` for a booking the company entered. */
  status: Extract<BookingStatus, "request" | "confirmed">;
  /** When the hold ends. */
  expiresAt: number | null;
}

/**
 * Gives an `unverified` row the first of `unitIds` that is free, and the new status. `null` when none
 * is, or the row's link has run out. `unitIds` are the product's active units, preferred first.
 */
export async function takeUnit(
  db: Db,
  row: Span,
  unitIds: readonly string[],
  { status, expiresAt }: Taking,
  now: number,
): Promise<BookingRow | null> {
  for (const unitId of unitIds) {
    const [taken] = await db
      .update(booking)
      .set({
        status,
        unitId,
        expiresAt,
        requestedAt: now,
        decidedAt: status === "confirmed" ? new Date(now).toISOString() : null,
      })
      .where(
        and(
          eq(booking.id, row.id),
          eq(booking.status, "unverified"),
          gt(booking.expiresAt, now),
          noBooking(db, unitId, row, now),
          noBlockOrBusy(db, unitId, row),
        ),
      )
      .returning();
    if (taken) return taken;
  }
  return null;
}

type Change = Exclude<BookingAction, "verify">;

const CHANGES: Record<Change, { to: BookingStatus; when: (now: number) => SQL }> = {
  confirm: { to: "confirmed", when: (now) => live(now) },
  decline: { to: "declined", when: (now) => live(now) },
  cancelByCustomer: {
    to: "cancelled_by_customer",
    when: (now) => or(live(now), and(eq(booking.status, "confirmed"), gt(booking.blockStart, now)))!,
  },
  cancelByCompany: {
    to: "cancelled_by_company",
    when: (now) => and(eq(booking.status, "confirmed"), gt(booking.blockEnd, now))!,
  },
  expire: { to: "expired", when: (now) => and(eq(booking.status, "request"), lte(booking.expiresAt, now))! },
  complete: { to: "completed", when: (now) => and(eq(booking.status, "confirmed"), lte(booking.blockEnd, now))! },
};

const live = (now: number) => and(eq(booking.status, "request"), gt(booking.expiresAt, now))!;

/**
 * Makes the change if it is still allowed, and returns the row as it is after it; `null` when nothing
 * was changed. `only` narrows whose booking it may be.
 */
export async function changeStatus(
  db: Db,
  id: string,
  change: Change,
  now: number,
  { only, reason }: { only?: SQL; reason?: string } = {},
): Promise<BookingRow | null> {
  const { to, when } = CHANGES[change];
  const whose = and(eq(booking.id, id), only);
  const conditions = [whose, when(now)];
  if (change === "confirm") {
    // The hold keeps others out, but a request verified at the very moment it ran out must not pass it.
    const row = await db.select().from(booking).where(whose).get();
    if (!row?.unitId) return null;
    conditions.push(noBooking(db, row.unitId, row, now));
  }
  const [changed] = await db
    .update(booking)
    .set({ status: to, decidedAt: new Date(now).toISOString(), ...(reason ? { cancelReason: reason } : {}) })
    .where(and(...conditions))
    .returning();
  return changed ?? null;
}
