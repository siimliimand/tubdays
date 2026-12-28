/**
 * One submission of the booking form: checks, store unverified, email the link. Nothing is held until
 * the link is used. Server code only; logs carry the booking id and the kind of error.
 */
import { and, count, eq, gt, inArray } from "drizzle-orm";
import { appOrigin } from "@/lib/account/mail";
import { normalizeEmail, randomToken, sha256 } from "@/lib/account/tokens";
import { createDb } from "@/lib/db/client";
import { booking } from "@/lib/db/schema";
import { deliveryAddress } from "@/lib/email/recipient";
import { getBinding, getEnv } from "@/lib/env";
import type { Geocoder } from "@/lib/geo/types";
import { t } from "@/lib/i18n";
import { verifyTurnstile } from "@/lib/turnstile";
import { findBookingCompany } from "./company";
import { MAX_OPEN_REQUESTS, type BookingState } from "./form";
import { bookingLink, notify } from "./notify";
import { makeOffer } from "./offer";
import { VERIFY_TTL_MS } from "./status";
import type { CustomerChannel } from "./types";
import { parseContact, selectionOf } from "./validate";

export interface Visitor {
  ip: string | null;
  /** The `Origin` and `Host` headers of the request. */
  origin: string | null;
  host: string | null;
}

/** Whether the form was posted from our own pages. Browsers send `Origin` with every such request. */
export function sameOrigin({ origin, host }: Pick<Visitor, "origin" | "host">): boolean {
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** `channel` is the route's, never a field of the form. */
export async function submitBooking(
  form: FormData,
  { slug, channel }: { slug: string; channel: CustomerChannel },
  visitor: Visitor,
  geocoder: Geocoder,
  now = new Date(),
): Promise<BookingState> {
  if (!sameOrigin(visitor)) return { error: t("booking.error.failed") };

  const parsed = parseContact(form, ["name", "email", "phone"]);
  const accepted = form.get("accept") === "on";
  if (!parsed.ok || !accepted) {
    const errors = parsed.ok ? {} : parsed.errors;
    return { errors: accepted ? errors : { ...errors, accept: t("booking.error.accept") } };
  }

  // The IP address is only the limiter's key and part of the robot check; it is not stored or logged.
  const { success } = await getBinding("BOOKING_RATE_LIMIT").limit({ key: visitor.ip ?? "unknown" });
  if (!success) return { error: t("booking.error.rateLimit") };
  const robot = form.get("cf-turnstile-response");
  if (!(await verifyTurnstile(typeof robot === "string" ? robot : null, visitor.ip))) {
    return { error: t("booking.error.robot") };
  }

  const db = createDb(getBinding("DB"));
  const company = await findBookingCompany(db, slug, now);
  if (!company) return { error: t("booking.error.closed") };

  const selection = selectionOf(form);
  const result = await makeOffer(db, company, selection, geocoder, now);
  if (!result.ok) {
    return result.field ? { errors: { [result.field]: result.message } } : { error: result.message };
  }
  const { offer } = result;
  // What the customer saw is what the booking keeps, so a price that changed meanwhile is shown again.
  if (Number(form.get("total")) !== offer.total) return { error: t("booking.error.priceChanged") };

  const id = crypto.randomUUID();
  const token = randomToken();
  const email = normalizeEmail(parsed.value.email);
  const { interval, place, product } = offer;
  const [row] = await db
    .insert(booking)
    .values({
      id,
      companyId: company.id,
      productId: product.id,
      channel,
      status: "unverified",
      startDate: selection.startDate,
      endDate: selection.endDate,
      startsAt: interval.start,
      endsAt: interval.end,
      blockStart: interval.blockStart,
      blockEnd: interval.blockEnd,
      fulfilment: selection.fulfilment,
      address: place?.address ?? null,
      lat: place?.lat ?? null,
      lng: place?.lng ?? null,
      customerName: parsed.value.name,
      customerEmail: email,
      customerPhone: parsed.value.phone,
      notes: parsed.value.notes || null,
      priceTotal: offer.total,
      priceSnapshot: { productName: product.name, lines: offer.lines },
      termsSnapshot: company.settings,
      createdAt: now.toISOString(),
      expiresAt: now.getTime() + VERIFY_TTL_MS,
      tokenHash: await sha256(token),
    })
    .returning();
  const remove = () => db.delete(booking).where(eq(booking.id, id));

  // Counted after the insert, so that submissions at the same moment cannot all slip under the limit.
  const [open] = await db
    .select({ count: count() })
    .from(booking)
    .where(
      and(
        eq(booking.customerEmail, email),
        inArray(booking.status, ["unverified", "request"]),
        gt(booking.expiresAt, now.getTime()),
      ),
    );
  if (open.count > MAX_OPEN_REQUESTS) {
    await remove();
    return { error: t("booking.error.tooMany") };
  }

  const env = getEnv();
  const origin = appOrigin(env.ENVIRONMENT, visitor.host);
  if (!(await notify(db, env, row, { kind: "verify", to: "customer", link: bookingLink(origin, token) }))) {
    await remove();
    return { error: t("booking.error.failed") };
  }
  // Outside production mail goes to the test recipient only; without one there is no link to send.
  return { result: deliveryAddress(env, email) ? "sent" : "suppressed" };
}

