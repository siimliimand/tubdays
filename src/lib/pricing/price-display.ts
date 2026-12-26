/**
 * The rule for what price may be shown for a company (docs/02 §2.4). Pages, the widget and the API
 * must go through `priceDisplay` rather than call `quote` for a company directly.
 */
import { diffDays, isLocalDate } from "./dates";
import { fromPrice } from "./from-price";
import { quote } from "./quote";
import type {
  DeliveryRule,
  Extra,
  LocalDate,
  Money,
  PricingProduct,
  Quote,
  QuoteErrorCode,
  QuoteRequest,
} from "./types";

/** A public price checked longer ago than this is no longer shown. */
export const PRICE_STALE_DAYS = 180;

export type PriceStatus = "none" | "public_from" | "confirmed" | "bookable";

/** A "from" price found on a public page. */
export interface PublicPrice {
  amount: Money;
  /** URL of the page the price was read from. */
  source: string;
  checkedAt: LocalDate;
}

export interface DisplayCompany {
  priceStatus: PriceStatus;
  /** Used for `public_from`. */
  publicPrice?: PublicPrice;
  /** Price data the company has confirmed. Used for `confirmed` and `bookable`. */
  pricing?: { product: PricingProduct; deliveryRule: DeliveryRule; extras: readonly Extra[] };
}

/** What the customer has filled in so far. A quote needs `start`, `end` and `fulfilment`. */
export type DisplayRequest = Partial<QuoteRequest>;

export type PriceDisplay =
  | { kind: "ask"; reason: "NO_PRICE" | "STALE" }
  | { kind: "from"; amount: Money; source?: string; checkedAt?: LocalDate }
  | { kind: "estimate"; quote: Quote }
  | { kind: "exact"; quote: Quote }
  | { kind: "unavailable"; reason: QuoteErrorCode; requiredDays?: number };

const NO_PRICE: PriceDisplay = { kind: "ask", reason: "NO_PRICE" };

function publicDisplay(price: PublicPrice | undefined, now: LocalDate): PriceDisplay {
  // Without a source and a checked date the price can't be attributed, so it isn't shown.
  if (!price?.source || !isLocalDate(price.checkedAt)) return NO_PRICE;
  if (diffDays(price.checkedAt, now) > PRICE_STALE_DAYS) return { kind: "ask", reason: "STALE" };
  return { kind: "from", amount: price.amount, source: price.source, checkedAt: price.checkedAt };
}

function calculatedDisplay(
  kind: "estimate" | "exact",
  pricing: DisplayCompany["pricing"],
  request: DisplayRequest,
  now: LocalDate,
): PriceDisplay {
  if (!pricing) return NO_PRICE;
  const { product, deliveryRule, extras } = pricing;
  const { start, end, fulfilment } = request;
  if (!start || !end || !fulfilment) return { kind: "from", amount: fromPrice(product, extras, now) };

  const result = quote(product, deliveryRule, extras, { start, end, fulfilment, extras: request.extras });
  if (result.ok) return { kind, quote: result.quote };

  const { error } = result;
  return error.code === "MIN_LENGTH"
    ? { kind: "unavailable", reason: error.code, requiredDays: error.requiredDays }
    : { kind: "unavailable", reason: error.code };
}

/** `now` is today's date in Europe/Tallinn. */
export function priceDisplay(company: DisplayCompany, request: DisplayRequest, now: LocalDate): PriceDisplay {
  switch (company.priceStatus) {
    case "public_from":
      return publicDisplay(company.publicPrice, now);
    case "confirmed":
      return calculatedDisplay("estimate", company.pricing, request, now);
    case "bookable":
      return calculatedDisplay("exact", company.pricing, request, now);
    default:
      // `none`, and any unexpected value from the database: never show an amount.
      return NO_PRICE;
  }
}
