/** What a customer does with the link in their email. Server code only. */
import { eq } from "drizzle-orm";
import { appOrigin } from "@/lib/account/mail";
import { sha256 } from "@/lib/account/tokens";
import { asInstant } from "@/lib/availability";
import { unitOccupancy } from "@/lib/booking-setup/occupancy";
import { companiesWithBooking } from "@/lib/booking-setup/ready";
import type { Db } from "@/lib/db/client";
import { recordReferralEvent } from "@/lib/db/referral";
import { booking, company } from "@/lib/db/schema";
import { bookingLink, channelPage, notify } from "./notify";
import { HOLD_MS, nextStatus } from "./status";
import { changeStatus, takeUnit, type BookingRow } from "./store";
import { startWorkflow } from "./start";

export interface FoundBooking {
  row: BookingRow;
  company: { slug: string; name: string; phone: string | null; email: string | null };
}

export async function findByToken(db: Db, token: string): Promise<FoundBooking | null> {
  const found = await db
    .select({
      row: booking,
      company: { slug: company.slug, name: company.name, phone: company.phone, email: company.email },
    })
    .from(booking)
    .innerJoin(company, eq(company.id, booking.companyId))
    .where(eq(booking.tokenHash, await sha256(token)))
    .get();
  return found ?? null;
}

/**
 * `requested`: a unit is held. `taken`: the dates went to someone else. `closed`: the company takes no
 * bookings any more. `gone`: the link ran out or the rental time passed. `done`: used already.
 */
export type Verification = "requested" | "taken" | "closed" | "gone" | "done";

export async function verifyBooking(db: Db, env: Cloudflare.Env, token: string, now: Date): Promise<Verification> {
  const found = await findByToken(db, token);
  if (!found) return "gone";
  const { row } = found;
  const time = now.getTime();
  if (row.status !== "unverified") return "done";
  if (nextStatus(row, "verify", time) === null || row.startsAt <= time) return "gone";
  if (!(await companiesWithBooking(db, now, found.company.slug)).size) return "closed";

  const span = { start: asInstant(row.blockStart), end: asInstant(row.blockEnd) };
  const { units } = await unitOccupancy(db, row.companyId, span, asInstant(time));
  const own = units.filter((unit) => unit.productId === row.productId && unit.active).map((unit) => unit.id);
  // A hold does not outlast the time the rental was to start.
  const expiresAt = Math.min(time + HOLD_MS, row.startsAt);
  const held = await takeUnit(db, row, own, { status: "request", expiresAt }, time);
  // Nothing taken: either the dates are gone, or the link was used in the meantime.
  if (!held) return (await findByToken(db, token))?.row.status === "unverified" ? "taken" : "done";

  await startWorkflow(env, held.id);
  try {
    const page = channelPage(held.channel, found.company.slug);
    await recordReferralEvent(db, { companyId: held.companyId, type: "booking_request", page, channel: held.channel }, now);
  } catch (error) {
    console.error(`Booking ${held.id} not counted`, error instanceof Error ? error.name : typeof error);
  }
  const link = bookingLink(appOrigin(env.ENVIRONMENT, null), token);
  await notify(db, env, held, { kind: "requested", to: "both", link });
  return "requested";
}

/** False when there is nothing to cancel (any more). Frees the unit and emails both sides. */
export async function cancelBooking(db: Db, env: Cloudflare.Env, token: string, now: Date): Promise<boolean> {
  const found = await findByToken(db, token);
  if (!found) return false;
  const only = eq(booking.tokenHash, found.row.tokenHash!);
  const cancelled = await changeStatus(db, found.row.id, "cancelByCustomer", now.getTime(), { only });
  if (!cancelled) return false;
  await notify(db, env, cancelled, { kind: "cancelledByCustomer", to: "both" });
  return true;
}
