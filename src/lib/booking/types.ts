/** Where a booking was made. `manual` is a phone booking the company entered itself. */
export const BOOKING_CHANNELS = ["portal", "widget", "link", "manual"] as const;
export type BookingChannel = (typeof BOOKING_CHANNELS)[number];

/** The channels a customer can book on. */
export type CustomerChannel = Exclude<BookingChannel, "manual">;

/** See `status.ts` for which may follow which. */
export const BOOKING_STATUSES = [
  "unverified",
  "request",
  "confirmed",
  "completed",
  "declined",
  "cancelled_by_customer",
  "cancelled_by_company",
  "expired",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const FULFILMENTS = ["delivery", "pickup"] as const;
export type Fulfilment = (typeof FULFILMENTS)[number];

/** The price as it was shown to the customer. Never recalculated. */
export interface PriceSnapshot {
  productName: string;
  lines: { label: string; total: number }[];
}

/** The company's terms as the customer accepted them. */
export interface TermsSnapshot {
  rentalTerms: string;
  cancellationPolicy: string;
  deliveryFrom: string;
  deliveryTo: string;
  pickupBy: string;
}
