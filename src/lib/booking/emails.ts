/**
 * The booking emails, as plain text. Those of widget, link and manual bookings must never mention or
 * link to another company: only a `portal` booking gets a search link.
 */
import { formatDate, formatEuro, message } from "@/lib/directory/format";
import { t, type MessageKey } from "@/lib/i18n";
import type { EmailText } from "@/lib/inquiry/emails";
import type { BookingChannel, Fulfilment } from "./types";

export interface MailBooking {
  companyName: string;
  companyPhone: string | null;
  companyEmail: string | null;
  channel: BookingChannel;
  productName: string;
  startDate: string;
  endDate: string;
  deliveryFrom: string;
  deliveryTo: string;
  pickupBy: string;
  fulfilment: Fulfilment;
  address: string | null;
  /** Cents; a manual booking may have none. */
  total: number | null;
}

export type CustomerKind =
  | "verify"
  | "requested"
  | "confirmed"
  | "declined"
  | "expired"
  | "cancelledByCompany"
  | "cancelledByCustomer"
  | "reminder";

export type CompanyKind = Exclude<CustomerKind, "verify">;

export interface CustomerExtra {
  /** The customer's page of this booking. Only while the token is at hand: it is not stored. */
  link?: string;
  /** When the hold ends, already in words. */
  holdUntil?: string;
  reason?: string | null;
  /** A search for the same dates and place. Used for `portal` bookings only. */
  searchLink?: string;
}

export interface CompanyExtra {
  dashboard: string;
  customer: { name: string | null; email: string | null; phone: string | null; notes: string | null };
  holdUntil?: string;
  reason?: string | null;
}

const paragraphs = (parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join("\n\n");

const lines = (fields: [MessageKey, string | null | undefined][]) =>
  fields
    .filter(([, value]) => value)
    .map(([label, value]) => `${t(label)}: ${value}`)
    .join("\n");

function summary(booking: MailBooking): string {
  const delivered = booking.fulfilment === "delivery";
  return lines([
    ["booking.email.label.product", booking.productName],
    [
      delivered ? "booking.email.label.delivery" : "booking.email.label.collect",
      message("booking.email.window", {
        date: formatDate(booking.startDate),
        from: booking.deliveryFrom,
        to: booking.deliveryTo,
      }),
    ],
    [
      delivered ? "booking.email.label.pickup" : "booking.email.label.return",
      message("booking.email.by", { date: formatDate(booking.endDate), time: booking.pickupBy }),
    ],
    ["booking.email.label.address", booking.address],
    ["booking.email.label.total", booking.total === null ? null : formatEuro(booking.total)],
  ]);
}

const contacts = ({ companyName, companyPhone, companyEmail }: MailBooking) =>
  lines([
    ["booking.email.label.company", companyName],
    ["booking.email.label.phone", companyPhone],
    ["booking.email.label.email", companyEmail],
  ]);

/** Kinds after which the booking is over without a rental: the customer may look elsewhere. */
const ENDED: CustomerKind[] = ["declined", "expired", "cancelledByCompany"];

export function customerEmail(kind: CustomerKind, booking: MailBooking, extra: CustomerExtra = {}): EmailText {
  const values = { company: booking.companyName, date: formatDate(booking.startDate) };
  return {
    subject: message(`booking.email.customer.${kind}.subject`, values),
    text: paragraphs([
      t("booking.email.greeting"),
      message(`booking.email.customer.${kind}.intro`, values),
      summary(booking),
      extra.reason && `${t("booking.email.label.reason")}: ${extra.reason}`,
      extra.holdUntil && message("booking.email.customer.hold", { until: extra.holdUntil }),
      extra.link && message(kind === "verify" ? "booking.email.customer.verifyLink" : "booking.email.customer.link", { url: extra.link }),
      kind === "confirmed" && !extra.link && t("booking.email.customer.earlierLink"),
      kind === "reminder" && t("booking.email.customer.earlierLink"),
      // The first email goes to whatever address was typed, so it offers nothing but the link.
      kind === "verify" ? t("booking.email.customer.ignore") : contacts(booking),
      ENDED.includes(kind) &&
        booking.channel === "portal" &&
        extra.searchLink &&
        message("booking.email.customer.alternatives", { url: extra.searchLink }),
      t("booking.email.customer.contract"),
    ]),
  };
}

/** Kinds where the customer was written to about what happened. */
const TOLD: CompanyKind[] = ["confirmed", "declined", "expired", "cancelledByCompany"];

export function companyEmail(kind: CompanyKind, booking: MailBooking, extra: CompanyExtra): EmailText {
  const { customer } = extra;
  const values = { company: booking.companyName, date: formatDate(booking.startDate) };
  return {
    subject: message(`booking.email.company.${kind}.subject`, values),
    text: paragraphs([
      t("booking.email.greeting"),
      message(`booking.email.company.${kind}.intro`, values),
      summary(booking),
      lines([
        ["booking.email.label.name", customer.name],
        ["booking.email.label.email", customer.email],
        ["booking.email.label.phone", customer.phone],
        ["booking.email.label.notes", customer.notes],
      ]),
      extra.reason && `${t("booking.email.label.reason")}: ${extra.reason}`,
      extra.holdUntil && message("booking.email.company.hold", { until: extra.holdUntil }),
      TOLD.includes(kind) && customer.email && t("booking.email.company.told"),
      message("booking.email.company.dashboard", { url: extra.dashboard }),
    ]),
  };
}
