/** Shapes shared by the booking forms and their actions. Safe to use in client components. */
import type { Fulfilment } from "./types";

export const MAX_NAME = 100;
export const MAX_PHONE = 30;
export const MAX_NOTES = 1000;
export const MAX_ADDRESS = 200;
export const MAX_REASON = 500;
/** How far ahead a rental may start. */
export const MAX_DAYS_AHEAD = 365;
/** Requests of one email address that are not yet answered, over all companies. */
export const MAX_OPEN_REQUESTS = 3;

export type BookingField =
  | "productId"
  | "startDate"
  | "endDate"
  | "fulfilment"
  | "address"
  | "extra"
  | "name"
  | "email"
  | "phone"
  | "notes"
  | "accept";

export type BookingErrors = Partial<Record<BookingField, string>>;

/** What the price is asked about. `addressQuery` is what was typed when `address` was chosen. */
export interface Selection {
  productId: string;
  startDate: string;
  endDate: string;
  fulfilment: Fulfilment;
  address: string;
  addressQuery: string;
  /** `id` or `id:quantity`. */
  extras: string[];
}

/** What the customer is shown before submitting. */
export type Preview =
  | { ok: true; total: number; lines: { label: string; total: number }[] }
  | { ok: false; message: string; field?: BookingField };

export interface BookingState {
  /** `sent`: the confirmation link is in the email. `suppressed`: nowhere to send it outside production. */
  result?: "sent" | "suppressed";
  errors?: BookingErrors;
  error?: string;
}
