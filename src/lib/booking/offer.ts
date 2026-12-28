/** What one selection costs and whether a unit is free for it. Server code only. */
import { asInstant, freeUnits } from "@/lib/availability";
import { unitOccupancy } from "@/lib/booking-setup/occupancy";
import type { Db } from "@/lib/db/client";
import { message } from "@/lib/directory/format";
import { estonianDate } from "@/lib/directory/today";
import { lineLabel } from "@/lib/estimate/format";
import type { CustomerPoint, Geocoder } from "@/lib/geo/types";
import type { MessageKey } from "@/lib/i18n";
import { diffDays, isLocalDate } from "@/lib/pricing/dates";
import type { ExtraSelection } from "@/lib/pricing/types";
import type { BookableProduct, BookingCompany } from "./company";
import { MAX_DAYS_AHEAD, type BookingField, type Selection } from "./form";
import { bookingInterval, type BookingInterval } from "./interval";
import { bookingPrice, type NoPriceReason } from "./price";

export interface Offer {
  product: BookableProduct;
  interval: BookingInterval;
  total: number;
  lines: { label: string; total: number }[];
  /** Only for a delivery. */
  place: { address: string; lat: number; lng: number } | null;
}

export type OfferResult = { ok: true; offer: Offer } | { ok: false; message: string; field?: BookingField };

const REASONS: Record<NoPriceReason, [MessageKey, BookingField]> = {
  NO_DATE: ["estimate.reason.NO_DATE", "startDate"],
  TOO_LONG: ["estimate.reason.TOO_LONG", "endDate"],
  MIN_LENGTH: ["estimate.reason.MIN_LENGTH", "endDate"],
  INVALID_RANGE: ["booking.error.dateOrder", "endDate"],
  NO_PLACE: ["booking.error.address", "address"],
  INVALID_DISTANCE: ["booking.error.address", "address"],
  UNKNOWN_FEE: ["estimate.reason.UNKNOWN_FEE", "address"],
  UNKNOWN_AREA: ["estimate.reason.UNKNOWN_AREA", "address"],
  OUTSIDE_AREA: ["estimate.reason.OUTSIDE_AREA", "address"],
  OUT_OF_AREA: ["estimate.reason.OUTSIDE_AREA", "address"],
  NO_PICKUP: ["estimate.reason.NO_PICKUP", "fulfilment"],
  PICKUP_NOT_AVAILABLE: ["estimate.reason.NO_PICKUP", "fulfilment"],
  UNKNOWN_EXTRA: ["booking.error.extra", "extra"],
  INVALID_QUANTITY: ["booking.error.extra", "extra"],
  NO_RATE: ["booking.error.product", "productId"],
};

const no = (key: MessageKey, field?: BookingField, values?: Record<string, number>): OfferResult => ({
  ok: false,
  message: message(key, values),
  field,
});

/** `id` or `id:quantity`, each extra once. */
function parseExtras(values: readonly string[]): ExtraSelection[] | null {
  const selected = new Map<string, ExtraSelection>();
  for (const value of values) {
    const [, id, quantity] = /^([^:]+)(?::(\d{1,4}))?$/.exec(value) ?? [];
    const units = quantity === undefined ? 1 : Number(quantity);
    if (!id || selected.has(id) || units < 1 || units > 1000) return null;
    selected.set(id, { id, quantity: units });
  }
  return [...selected.values()];
}

/**
 * The delivery point of an address the visitor picked. It is looked up again here, so that the distance
 * is never the browser's word: `query` is what was typed, `address` the suggestion chosen.
 */
async function findPlace(geocoder: Geocoder, query: string, address: string) {
  const found = await geocoder.search(query, { manual: true });
  if (!found.ok) return "unavailable";
  return found.suggestions.find((suggestion) => suggestion.label === address) ?? null;
}

export async function makeOffer(
  db: Db,
  company: BookingCompany,
  selection: Selection,
  geocoder: Geocoder,
  now: Date,
): Promise<OfferResult> {
  const { startDate, endDate, fulfilment } = selection;
  const today = estonianDate(now);
  const product = company.products.find((own) => own.id === selection.productId);
  if (!product) return no("booking.error.product", "productId");
  if (!isLocalDate(startDate)) return no("booking.error.date", "startDate");
  if (!isLocalDate(endDate)) return no("booking.error.date", "endDate");
  if (endDate <= startDate) return no("booking.error.dateOrder", "endDate");
  if (startDate < today || diffDays(today, startDate) > MAX_DAYS_AHEAD) return no("booking.error.dateRange", "startDate");
  const extras = parseExtras(selection.extras);
  if (!extras) return no("booking.error.extra", "extra");

  let place: Offer["place"] = null;
  let point: CustomerPoint | undefined;
  if (fulfilment === "delivery") {
    if (!selection.address) return no("booking.error.address", "address");
    const found = await findPlace(geocoder, selection.addressQuery || selection.address, selection.address);
    if (found === "unavailable") return no("search.address.unavailable", "address");
    if (!found) return no("booking.error.address", "address");
    point = { lat: found.lat, lng: found.lng, countyCode: found.countyCode };
    place = { address: found.label, lat: found.lat, lng: found.lng };
  }

  const price = bookingPrice(
    company.listing,
    { productId: product.id, startDate, endDate, fulfilment, point, extras },
    today,
  );
  if (!price.ok) {
    const [key, field] = REASONS[price.reason];
    return no(key, field, { days: price.requiredDays ?? 0 });
  }

  const interval = bookingInterval(company.settings, product.buffer, startDate, endDate);
  if (interval.start <= now.getTime()) return no("booking.error.tooSoon", "startDate");

  const blocked = { start: asInstant(interval.blockStart), end: asInstant(interval.blockEnd) };
  const instant = asInstant(now.getTime());
  const { units, occupancy } = await unitOccupancy(db, company.id, blocked, instant);
  const own = units.filter((unit) => unit.productId === product.id);
  if (!freeUnits(own, blocked, occupancy, instant).length) return no("booking.error.taken", "startDate");

  return {
    ok: true,
    offer: {
      product,
      interval,
      total: price.quote.total,
      lines: price.quote.lines.map((line) => ({ label: lineLabel(line), total: line.total })),
      place,
    },
  };
}

