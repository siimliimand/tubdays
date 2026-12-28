/**
 * Which status may follow which, and when. The database statements repeat these conditions, so that a
 * change that raced with another one writes nothing.
 */
import type { BookingStatus } from "./types";

/** How long the emailed link turns a submitted form into a request. */
export const VERIFY_TTL_MS = 60 * 60_000;
/** How long a request holds a unit. An open question in docs/09. */
export const HOLD_MS = 24 * 3_600_000;
/** When the company is reminded of a request it has not answered. */
export const COMPANY_REMINDER_AFTER_MS = 8 * 3_600_000;

export type BookingAction =
  | "verify"
  | "confirm"
  | "decline"
  | "cancelByCustomer"
  | "cancelByCompany"
  | "expire"
  | "complete";

/** The times are UTC epoch ms; `expiresAt` is the link's end while unverified, then the hold's. */
export interface BookingTimes {
  status: BookingStatus;
  expiresAt: number | null;
  blockStart: number;
  blockEnd: number;
}

/** A link or hold ends at `expiresAt`: at that instant it is over, as in the availability engine. */
const alive = ({ expiresAt }: BookingTimes, now: number) => expiresAt !== null && expiresAt > now;

/** The status after `action`, or `null` when it is not allowed (any more). */
export function nextStatus(booking: BookingTimes, action: BookingAction, now: number): BookingStatus | null {
  const { status } = booking;
  const request = status === "request" && alive(booking, now);
  const confirmed = status === "confirmed";

  switch (action) {
    case "verify":
      return status === "unverified" && alive(booking, now) ? "request" : null;
    case "confirm":
      return request ? "confirmed" : null;
    case "decline":
      return request ? "declined" : null;
    case "cancelByCustomer":
      return request || (confirmed && now < booking.blockStart) ? "cancelled_by_customer" : null;
    case "cancelByCompany":
      return confirmed && now < booking.blockEnd ? "cancelled_by_company" : null;
    case "expire":
      return status === "request" && !alive(booking, now) ? "expired" : null;
    case "complete":
      return confirmed && now >= booking.blockEnd ? "completed" : null;
  }
}

/** The status to show: a request whose hold ran out is expired even before anything wrote that. */
export function effectiveStatus(booking: BookingTimes, now: number): BookingStatus {
  return nextStatus(booking, "expire", now) ?? nextStatus(booking, "complete", now) ?? booking.status;
}
