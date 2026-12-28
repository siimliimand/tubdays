/**
 * The exact price of one booking, from the company's confirmed rates, always calculated on the server.
 * It is what the customer is shown and what the booking keeps.
 */
import type { DirectoryCompany } from "../directory/types";
import { freshRates, fulfilment, MAX_RENTAL_DAYS, type NoTotalReason } from "../estimate/calculate";
import type { CustomerPoint } from "../geo/types";
import { diffDays, isLocalDate } from "../pricing/dates";
import { priceDisplay } from "../pricing/price-display";
import type { ExtraSelection, LocalDate, Quote, QuoteErrorCode } from "../pricing/types";
import type { Fulfilment } from "./types";

export interface PriceSelection {
  productId: string;
  startDate: string;
  /** The day the tub is picked up; not charged. */
  endDate: string;
  fulfilment: Fulfilment;
  /** Where to deliver to. */
  point?: CustomerPoint;
  extras: readonly ExtraSelection[];
}

export type NoPriceReason = NoTotalReason | QuoteErrorCode | "NO_RATE";

export type BookingPrice =
  | { ok: true; quote: Quote; distanceKm?: number }
  | { ok: false; reason: NoPriceReason; requiredDays?: number };

export function bookingPrice(company: DirectoryCompany, selection: PriceSelection, today: LocalDate): BookingPrice {
  const { productId, startDate, endDate, point, extras: chosen } = selection;
  if (!isLocalDate(startDate) || !isLocalDate(endDate) || endDate <= startDate) {
    return { ok: false, reason: "INVALID_RANGE" };
  }
  if (diffDays(startDate, endDate) > MAX_RENTAL_DAYS) return { ok: false, reason: "TOO_LONG" };

  const rate = freshRates(company, today).find((own) => own.product.id === productId);
  if (!rate) return { ok: false, reason: "NO_RATE" };

  const found = fulfilment(company, { mode: selection.fulfilment, point });
  if ("ok" in found) return found as BookingPrice;

  const { extras } = company.pricing!;
  const shown = priceDisplay(
    // Booking is on, so the price is exact; the company's stored price status is not changed.
    { priceStatus: "bookable", pricing: { product: rate.product, deliveryRule: found.rule, extras } },
    { start: startDate, end: endDate, fulfilment: found.way, extras: chosen },
    today,
  );
  if (shown.kind === "exact") {
    const distanceKm = found.way.type === "delivery" ? found.way.distanceKm : undefined;
    return { ok: true, quote: shown.quote, distanceKm };
  }
  if (shown.kind !== "unavailable") return { ok: false, reason: "NO_RATE" };
  return { ok: false, reason: shown.reason, requiredDays: shown.requiredDays };
}
