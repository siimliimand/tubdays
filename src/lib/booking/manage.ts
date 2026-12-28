/**
 * What a company does with its bookings. Every function takes the company's id from the caller's access
 * check and touches only that company's rows. Server code only.
 */
import { and, asc, desc, eq, gt, inArray, lte, or } from "drizzle-orm";
import { appOrigin } from "@/lib/account/mail";
import { normalizeEmail, randomToken, sha256 } from "@/lib/account/tokens";
import type { Db } from "@/lib/db/client";
import { booking, bookingSettings, product, productBuffer, unit } from "@/lib/db/schema";
import { estonianDate } from "@/lib/directory/today";
import { t } from "@/lib/i18n";
import { diffDays, isLocalDate } from "@/lib/pricing/dates";
import { MAX_ADDRESS, MAX_DAYS_AHEAD, MAX_REASON, type BookingErrors } from "./form";
import { bookingInterval } from "./interval";
import { bookingLink, notify } from "./notify";
import { startWorkflow } from "./start";
import { VERIFY_TTL_MS } from "./status";
import { changeStatus, takeUnit, type BookingRow } from "./store";
import { parseContact } from "./validate";

export const DECISIONS = ["confirm", "decline", "cancelByCompany"] as const;
export type Decision = (typeof DECISIONS)[number];

const NOTICES = { confirm: "confirmed", decline: "declined", cancelByCompany: "cancelledByCompany" } as const;

/** `refused`: not this company's, or no longer in a state that allows it. */
export async function decideBooking(
  db: Db,
  env: Cloudflare.Env,
  companyId: string,
  { id, decision, reason = "" }: { id: string; decision: Decision; reason?: string },
  now: Date,
): Promise<"done" | "refused" | "noReason"> {
  const why = reason.replace(/[\s\p{Cc}]+/gu, " ").trim().slice(0, MAX_REASON);
  if (decision === "cancelByCompany" && !why) return "noReason";
  const changed = await changeStatus(db, id, decision, now.getTime(), {
    only: eq(booking.companyId, companyId),
    reason: decision === "cancelByCompany" ? why : undefined,
  });
  if (!changed) return "refused";
  await notify(db, env, changed, { kind: NOTICES[decision], to: "both" });
  return "done";
}

export type ManualResult = { ok: true } | { ok: false; errors: Record<string, string> };

/** A booking the company took by phone or message: confirmed at once, if the unit is free. */
export async function addManualBooking(
  db: Db,
  env: Cloudflare.Env,
  companyId: string,
  form: FormData,
  now: Date,
): Promise<ManualResult> {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const contact = parseContact(form, ["name"]);
  const errors: BookingErrors & { form?: string; price?: string; unitId?: string } = contact.ok
    ? {}
    : { ...contact.errors };

  const today = estonianDate(now);
  const startDate = text("startDate");
  const endDate = text("endDate");
  if (!isLocalDate(startDate)) errors.startDate = t("booking.error.date");
  else if (startDate < today || diffDays(today, startDate) > MAX_DAYS_AHEAD) errors.startDate = t("booking.error.dateRange");
  if (!isLocalDate(endDate)) errors.endDate = t("booking.error.date");
  else if (isLocalDate(startDate) && (endDate <= startDate || diffDays(startDate, endDate) > MAX_DAYS_AHEAD)) {
    errors.endDate = t("booking.error.dateOrder");
  }

  const euros = text("price").replace(",", ".");
  if (euros && !/^\d{1,5}(\.\d{1,2})?$/.test(euros)) errors.price = t("booking.manual.priceError");

  const [own, settings] = await Promise.all([
    db
      .select({
        unitId: unit.id,
        productId: product.id,
        productName: product.name,
        beforeHours: productBuffer.beforeHours,
        afterHours: productBuffer.afterHours,
      })
      .from(unit)
      .innerJoin(product, eq(product.id, unit.productId))
      .leftJoin(productBuffer, eq(productBuffer.productId, product.id))
      .where(and(eq(unit.id, text("unitId")), eq(product.companyId, companyId), eq(unit.active, true)))
      .get(),
    db.select().from(bookingSettings).where(eq(bookingSettings.companyId, companyId)).get(),
  ]);
  if (!own) errors.unitId = t("booking.manual.unitError");
  const { deliveryFrom, deliveryTo, pickupBy } = settings ?? {};
  if (!deliveryFrom || !deliveryTo || !pickupBy) errors.form = t("booking.manual.noTimes");

  if (Object.keys(errors).length || !contact.ok || !own || !deliveryFrom || !deliveryTo || !pickupBy) {
    return { ok: false, errors };
  }

  const times = { deliveryFrom, deliveryTo, pickupBy };
  const buffer = own.beforeHours === null ? null : { beforeHours: own.beforeHours, afterHours: own.afterHours! };
  const interval = bookingInterval(times, buffer, startDate, endDate);
  const { name, phone, notes } = contact.value;
  const email = contact.value.email ? normalizeEmail(contact.value.email) : null;
  const address = text("address").slice(0, MAX_ADDRESS) || null;
  const token = email ? randomToken() : null;

  // Inserted as holding nothing, then given its unit by the same statement as every other booking.
  const [row] = await db
    .insert(booking)
    .values({
      companyId,
      productId: own.productId,
      channel: "manual",
      status: "unverified",
      startDate,
      endDate,
      startsAt: interval.start,
      endsAt: interval.end,
      blockStart: interval.blockStart,
      blockEnd: interval.blockEnd,
      fulfilment: form.get("fulfilment") === "delivery" ? "delivery" : "pickup",
      address,
      customerName: name,
      customerEmail: email,
      customerPhone: phone || null,
      notes: notes || null,
      priceTotal: euros ? Math.round(Number(euros) * 100) : null,
      priceSnapshot: { productName: own.productName, lines: [] },
      termsSnapshot: {
        ...times,
        rentalTerms: settings!.rentalTerms ?? "",
        cancellationPolicy: settings!.cancellationPolicy ?? "",
      },
      createdAt: now.toISOString(),
      expiresAt: now.getTime() + VERIFY_TTL_MS,
      tokenHash: token && (await sha256(token)),
    })
    .returning();

  const taken = await takeUnit(db, row, [own.unitId], { status: "confirmed", expiresAt: null }, now.getTime());
  if (!taken) {
    await db.delete(booking).where(eq(booking.id, row.id));
    return { ok: false, errors: { form: t("booking.error.taken") } };
  }
  await startWorkflow(env, taken.id);
  const link = token ? bookingLink(appOrigin(env.ENVIRONMENT, null), token) : undefined;
  await notify(db, env, taken, { kind: "confirmed", to: "both", link });
  return { ok: true };
}

const HISTORY_LIMIT = 50;

export interface ListedBooking extends BookingRow {
  unitName: string | null;
}

/** Requests waiting for an answer, confirmed bookings not yet over, and the latest of the rest. */
export async function companyBookings(db: Db, companyId: string, now: Date) {
  const time = now.getTime();
  const own = eq(booking.companyId, companyId);
  const waiting = and(eq(booking.status, "request"), gt(booking.expiresAt, time));
  const coming = and(eq(booking.status, "confirmed"), gt(booking.blockEnd, time));
  const select = (where: ReturnType<typeof and>) =>
    db
      .select({ row: booking, unitName: unit.name })
      .from(booking)
      .leftJoin(unit, eq(unit.id, booking.unitId))
      .where(and(own, where));
  const listed = (rows: Awaited<ReturnType<typeof select>>): ListedBooking[] =>
    rows.map(({ row, unitName }) => ({ ...row, unitName }));

  const [requests, confirmed, recent] = await Promise.all([
    select(waiting).orderBy(asc(booking.expiresAt)),
    select(coming).orderBy(asc(booking.startsAt)),
    // Unconfirmed forms are no business of the company's.
    select(
      or(
        inArray(booking.status, ["completed", "declined", "expired", "cancelled_by_customer", "cancelled_by_company"]),
        // A hold or a rental that is over, before anything wrote so.
        and(eq(booking.status, "request"), lte(booking.expiresAt, time)),
        and(eq(booking.status, "confirmed"), lte(booking.blockEnd, time)),
      ),
    )
      .orderBy(desc(booking.createdAt))
      .limit(HISTORY_LIMIT),
  ]);
  return {
    requests: listed(requests),
    confirmed: listed(confirmed),
    history: listed(recent),
  };
}

/** The units a booking can be entered for, named with their product. */
export function companyUnits(db: Db, companyId: string) {
  return db
    .select({ id: unit.id, name: unit.name, productName: product.name })
    .from(unit)
    .innerJoin(product, eq(product.id, unit.productId))
    .where(and(eq(product.companyId, companyId), eq(unit.active, true), eq(product.active, true)))
    .orderBy(asc(product.name), asc(unit.sortOrder), asc(unit.id));
}

/** Confirmed bookings not yet over, which removing the company or undoing its claim would strand. */
export async function futureBookingCount(db: Db, companyId: string, now: Date): Promise<number> {
  const rows = await db
    .select({ id: booking.id })
    .from(booking)
    .where(and(eq(booking.companyId, companyId), eq(booking.status, "confirmed"), gt(booking.blockEnd, now.getTime())));
  return rows.length;
}
