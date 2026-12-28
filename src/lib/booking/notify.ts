/**
 * Sends the emails about one booking. Best effort: the change has happened, so a failed send is logged
 * with the booking's id and nothing else, and never thrown.
 */
import { and, eq, isNotNull } from "drizzle-orm";
import { appOrigin } from "@/lib/account/mail";
import { toLocal, asInstant } from "@/lib/availability";
import type { Db } from "@/lib/db/client";
import { accountUser, company, companyUser } from "@/lib/db/schema";
import { formatDate } from "@/lib/directory/format";
import { sendEmail } from "@/lib/email";
import { deliveryAddress } from "@/lib/email/recipient";
import { PATHS } from "@/lib/seo/url";
import { EMPTY_QUERY, roundCoordinate, searchUrl } from "@/lib/search/params";
import { addDays } from "@/lib/pricing/dates";
import type { LocalDate } from "@/lib/pricing/types";
import { companyEmail, customerEmail, type CompanyKind, type CustomerKind, type MailBooking } from "./emails";
import type { BookingRow } from "./store";

export interface Notice {
  kind: CustomerKind;
  /** Who is told; the company is never sent `verify`. */
  to: "customer" | "company" | "both";
  /** The customer's page of the booking, when the token is at hand. */
  link?: string;
}

export const bookingLink = (origin: string, token: string) => `${origin}/broneering/${encodeURIComponent(token)}`;

export const dashboardPath = (slug: string) => `${"/minu/"}${encodeURIComponent(slug)}/broneeringud`;

/** A time as "14.06.2027 kell 15:30" in Estonia. */
export function localTime(instant: number): string {
  const { date, time } = toLocal(asInstant(instant));
  return `${formatDate(date)} kell ${time}`;
}

/** The same dates and, for a delivery, roughly the same place. */
function searchPath(row: BookingRow): string {
  const point =
    row.lat === null || row.lng === null ? undefined : { lat: roundCoordinate(row.lat), lng: roundCoordinate(row.lng) };
  return searchUrl({
    ...EMPTY_QUERY,
    point,
    selfPickup: row.fulfilment === "pickup",
    date: row.startDate as LocalDate,
    until: addDays(row.endDate as LocalDate, -1),
  });
}

async function mailBooking(db: Db, row: BookingRow) {
  const own = await db
    .select({ slug: company.slug, name: company.name, phone: company.phone, email: company.email })
    .from(company)
    .where(eq(company.id, row.companyId))
    .get();
  if (!own) return null;
  const booking: MailBooking = {
    companyName: own.name,
    companyPhone: own.phone,
    companyEmail: own.email,
    channel: row.channel,
    productName: row.priceSnapshot.productName,
    startDate: row.startDate,
    endDate: row.endDate,
    deliveryFrom: row.termsSnapshot.deliveryFrom,
    deliveryTo: row.termsSnapshot.deliveryTo,
    pickupBy: row.termsSnapshot.pickupBy,
    fulfilment: row.fulfilment,
    address: row.address,
    total: row.priceTotal,
  };
  return { booking, slug: own.slug };
}

/** Linked users who accepted the company terms. */
const companyRecipients = (db: Db, companyId: string) =>
  db
    .select({ email: accountUser.email })
    .from(companyUser)
    .innerJoin(accountUser, eq(accountUser.id, companyUser.userId))
    .where(and(eq(companyUser.companyId, companyId), isNotNull(companyUser.termsVersion)));

export async function notify(db: Db, env: Cloudflare.Env, row: BookingRow, notice: Notice): Promise<boolean> {
  const { kind, to, link } = notice;
  let sent = true;
  const log = (who: string, error: unknown) => {
    sent = false;
    console.error(`Booking ${row.id}: "${kind}" to the ${who} not sent`, error instanceof Error ? error.name : typeof error);
  };

  try {
    const found = await mailBooking(db, row);
    if (!found) return false;
    const { booking, slug } = found;
    const origin = appOrigin(env.ENVIRONMENT, null);
    const holdUntil = row.status === "request" && row.expiresAt ? localTime(row.expiresAt) : undefined;

    if (to !== "company" && row.customerEmail) {
      const address = deliveryAddress(env, row.customerEmail);
      if (address) {
        const content = customerEmail(kind, booking, {
          link,
          holdUntil: kind === "requested" ? holdUntil : undefined,
          reason: kind === "cancelledByCompany" ? row.cancelReason : undefined,
          searchLink: row.channel === "portal" ? `${origin}${searchPath(row)}` : undefined,
        });
        try {
          await sendEmail({ ...content, to: address, replyTo: booking.companyEmail ?? undefined, tag: `booking-${kind}` });
        } catch (error) {
          log("customer", error);
        }
      }
    }

    if (to !== "customer" && kind !== "verify") {
      const content = companyEmail(kind satisfies CompanyKind, booking, {
        dashboard: `${origin}${dashboardPath(slug)}`,
        customer: { name: row.customerName, email: row.customerEmail, phone: row.customerPhone, notes: row.notes },
        holdUntil: kind === "requested" || kind === "reminder" ? holdUntil : undefined,
        reason: kind === "cancelledByCompany" ? row.cancelReason : undefined,
      });
      for (const { email } of await companyRecipients(db, row.companyId)) {
        const address = deliveryAddress(env, email);
        if (!address) continue;
        try {
          await sendEmail({ ...content, to: address, tag: `booking-company-${kind}` });
        } catch (error) {
          log("company", error);
        }
      }
    }
  } catch (error) {
    log("parties", error);
  }
  return sent;
}

/** The referral page of a booking's channel. */
export const channelPage = (channel: BookingRow["channel"], slug: string) =>
  channel === "widget"
    ? `/vidin/${encodeURIComponent(slug)}`
    : channel === "link"
      ? `/broneeri/${encodeURIComponent(slug)}`
      : PATHS.company(slug);
