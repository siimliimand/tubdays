/** When an estimated total can be given, and what it is. Pure: no database or system clock. */
import type { ProductType } from "@/lib/db/validation";
import type { DirectoryCompany, DirectoryRate } from "@/lib/directory/types";
import { coverage } from "@/lib/geo/coverage";
import type { CustomerPoint } from "@/lib/geo/types";
import { addDays, diffDays } from "@/lib/pricing/dates";
import { fromPrice } from "@/lib/pricing/from-price";
import { PRICE_STALE_DAYS } from "@/lib/pricing/price-display";
import { quote } from "@/lib/pricing/quote";
import { isOfType, type SearchType } from "@/lib/search/constants";
import type { DeliveryRule, ExtraSelection, LocalDate, Money, Quote } from "@/lib/pricing/types";

export const MAX_RENTAL_DAYS = 14;

export type Mode = "delivery" | "pickup";

/** `from` and `to` are the first and the last rental day. */
export interface EstimateRequest {
  from?: LocalDate;
  to?: LocalDate;
  mode: Mode;
  point?: CustomerPoint;
  extras?: readonly ExtraSelection[];
}

export type NoTotalReason =
  | "NO_DATE"
  | "TOO_LONG"
  | "MIN_LENGTH"
  | "NO_PLACE"
  | "UNKNOWN_FEE"
  | "UNKNOWN_AREA"
  | "OUTSIDE_AREA"
  | "NO_PICKUP";

export type Estimate =
  | { ok: true; quote: Quote; days: number; distanceKm?: number }
  | { ok: false; reason: NoTotalReason; requiredDays?: number };

export interface ProductEstimate {
  type: ProductType;
  name: string;
  /** The product's "from" price. */
  from: Money;
  result: Estimate;
}

/** A rate confirmed longer ago than a public price stays good for is not used. */
export function isFresh(confirmedAt: LocalDate, now: LocalDate): boolean {
  return diffDays(confirmedAt, now) <= PRICE_STALE_DAYS;
}

export function freshRates(company: DirectoryCompany, now: LocalDate, type?: SearchType): DirectoryRate[] {
  return (company.pricing?.rates ?? []).filter(
    (rate) => isFresh(rate.confirmedAt, now) && isOfType(rate.type, type),
  );
}

/** Pick-up when asked for, or when there is nowhere to deliver to and the company offers it. */
export function defaultMode(
  company: DirectoryCompany,
  query: { selfPickup: boolean; point?: CustomerPoint },
): Mode {
  return query.selfPickup || (!query.point && company.selfPickup) ? "pickup" : "delivery";
}

const no = (reason: NoTotalReason, requiredDays?: number): Estimate => ({ ok: false, reason, requiredDays });

/** The rule and distance that get the tub to the customer, or why there is none. */
export function fulfilment(company: DirectoryCompany, { mode, point }: Pick<EstimateRequest, "mode" | "point">) {
  if (mode === "pickup") {
    if (!company.selfPickup) return no("NO_PICKUP");
    const rule: DeliveryRule = { id: "pickup", type: "free", selfPickup: true };
    return { rule, way: { type: "pickup" as const } };
  }
  if (!point) return no("NO_PLACE");
  const rule = company.pricing?.deliveryRule;
  if (!rule) return no("UNKNOWN_FEE");
  if (!company.serviceAreas.length) return no("UNKNOWN_AREA");
  const { covered, distanceKm } = coverage(point, company);
  if (!covered) return no("OUTSIDE_AREA");
  return { rule, way: { type: "delivery" as const, distanceKm } };
}

function estimate(
  company: DirectoryCompany,
  { product }: DirectoryRate,
  request: EstimateRequest,
): Estimate {
  const { from, to = from } = request;
  if (!from || !to) return no("NO_DATE");
  // The engine's end is the day after the last one.
  const end = addDays(to, 1);
  const days = diffDays(from, end);
  if (days > MAX_RENTAL_DAYS) return no("TOO_LONG");

  const found = fulfilment(company, request);
  if ("ok" in found) return found;

  const extras = company.pricing!.extras;
  const result = quote(product, found.rule, extras, {
    start: from,
    end,
    fulfilment: found.way,
    extras: request.extras,
  });
  if (result.ok) {
    const distanceKm = found.way.type === "delivery" ? found.way.distanceKm : undefined;
    return { ok: true, quote: result.quote, days, distanceKm };
  }
  switch (result.error.code) {
    case "MIN_LENGTH":
      return no("MIN_LENGTH", result.error.requiredDays);
    case "OUT_OF_AREA":
      return no("OUTSIDE_AREA");
    default:
      // Dates and extras are checked before this; anything else is a mistake in the caller.
      throw new RangeError(`Cannot estimate: ${result.error.code}`);
  }
}

/** One entry per product with a fresh rate, of one type when given. */
export function estimateProducts(
  company: DirectoryCompany,
  request: EstimateRequest,
  now: LocalDate,
  type?: SearchType,
): ProductEstimate[] {
  return freshRates(company, now, type).map((rate) => ({
    type: rate.type,
    name: rate.name,
    from: fromPrice(rate.product, company.pricing!.extras, now),
    result: estimate(company, rate, request),
  }));
}

/**
 * The cheapest total. Without any, the product that comes closest: the shortest minimum length,
 * otherwise the first one.
 */
export function cheapest(estimates: readonly ProductEstimate[]): ProductEstimate | undefined {
  const rank = ({ result }: ProductEstimate) =>
    result.ok ? [0, result.quote.total] : [1, result.requiredDays ?? Infinity];
  return [...estimates].sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return x[0] - y[0] || (x[1] === y[1] ? 0 : x[1] - y[1]);
  })[0];
}
