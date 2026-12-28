/**
 * The daily run over bookings: corrects statuses a lost Workflow instance left behind and erases
 * personal data on the schedule of `retention.ts`. Logs carry no customer data.
 */
// Relative imports: the Worker entry loads this file, as it does the other daily jobs.
import { and, eq, inArray, isNotNull, lt, lte, or } from "drizzle-orm";
import { createDb } from "../db/client";
import { booking } from "../db/schema";
import { notify } from "./notify";
import { DROPPED_STATUSES, retentionCutoffs } from "./retention";
import { changeStatus } from "./store";

export async function keepBookings({ env, now }: { env: Cloudflare.Env; now: Date }): Promise<void> {
  const db = createDb(env.DB);
  const time = now.getTime();

  const lapsed = await db
    .select({ id: booking.id })
    .from(booking)
    .where(and(eq(booking.status, "request"), lte(booking.expiresAt, time)));
  for (const { id } of lapsed) {
    const expired = await changeStatus(db, id, "expire", time);
    if (expired) await notify(db, env, expired, { kind: "expired", to: "both" });
  }
  const over = await db
    .select({ id: booking.id })
    .from(booking)
    .where(and(eq(booking.status, "confirmed"), lte(booking.blockEnd, time)));
  for (const { id } of over) await changeStatus(db, id, "complete", time);

  const cutoffs = retentionCutoffs(now);
  await db
    .update(booking)
    .set({
      customerName: null,
      customerEmail: null,
      customerPhone: null,
      address: null,
      lat: null,
      lng: null,
      notes: null,
      cancelReason: null,
    })
    .where(
      and(
        // Only rows that still hold something.
        or(isNotNull(booking.customerName), isNotNull(booking.customerEmail), isNotNull(booking.address)),
        or(
          and(eq(booking.status, "unverified"), lt(booking.createdAt, cutoffs.unverifiedCreatedBefore)),
          and(inArray(booking.status, [...DROPPED_STATUSES]), lt(booking.decidedAt, cutoffs.droppedDecidedBefore)),
          and(inArray(booking.status, ["request", "confirmed", "completed"]), lt(booking.endsAt, cutoffs.endedBefore)),
        ),
      ),
    );
}
