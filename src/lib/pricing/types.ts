/**
 * Input and output types of the pricing engine. These are deliberately independent of the database:
 * callers map their rows to these shapes. All amounts are integer euro cents, VAT included.
 */

/** Integer euro cents. */
export type Money = number;

/** Calendar date `YYYY-MM-DD` in Europe/Tallinn. Create with `parseLocalDate` or `localDate`. */
export type LocalDate = string & { readonly __brand: "LocalDate" };

/** 0 = Sunday … 6 = Saturday (same as `Date.getUTCDay`). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type DayClass = "weekday" | "weekend" | "holiday";

/** Prices per day class. `holiday` falls back to `weekend`, `weekend` falls back to `weekday`. */
export interface DayPrices {
  weekday?: Money;
  weekend?: Money;
  holiday?: Money;
}

export type BasePrices = DayPrices & { weekday: Money };

/** A range of calendar dates, both ends inclusive. */
export interface DateRange {
  from: LocalDate;
  to: LocalDate;
}

/**
 * Prices that replace the base prices inside a date range. For each day class the season price wins
 * over the base price; only when neither has one does the lookup fall back to the next class.
 * If several seasons price the same class on a day, the shortest range wins, then the one listed first.
 */
export interface SeasonRule {
  id: string;
  range: DateRange;
  prices: DayPrices;
}

/**
 * A fixed price for an exact date pattern. The rental must start on `startDay` and its last
 * calendar boundary (the exclusive end date) must be `length` days later.
 * Example: "Weekend Fri–Sun" is `{ startDay: 5, length: 2 }`.
 */
export interface PricePackage {
  id: string;
  /** Company's own name for the package, shown to customers as is. */
  name: string;
  startDay: Weekday;
  /** Number of rental days, at least 1. */
  length: number;
  price: Money;
}

/** Minimum rental length, for all dates or only rentals that include a day in `range`. */
export interface MinLengthRule {
  id: string;
  days: number;
  range?: DateRange;
}

export interface PricingProduct {
  id: string;
  prices: BasePrices;
  /** Defaults to Friday, Saturday and Sunday. */
  weekendDays?: readonly Weekday[];
  seasons?: readonly SeasonRule[];
  /** Price of each rental day after the first. */
  extraDay?: Money;
  /** When true, holidays after the first day keep their holiday price instead of `extraDay`. */
  holidayOverridesExtraDay?: boolean;
  packages?: readonly PricePackage[];
  minLengths?: readonly MinLengthRule[];
}

/** One distance band: applies up to and including `toKm`, above the previous band's `toKm`. */
export interface DistanceBand {
  toKm: number;
  fee: Money;
}

export type DeliveryFeeRule =
  | { type: "free" }
  | { type: "fixed"; amount: Money }
  | { type: "per_km"; perKm: Money; freeKm?: number; minFee?: Money }
  | { type: "bands"; bands: readonly DistanceBand[] };

export type DeliveryRule = DeliveryFeeRule & {
  id: string;
  /** Maximum delivery distance, inclusive. Band rules are also limited by their last band. */
  maxKm?: number;
  /** Charge the fee twice (delivery and collection). */
  roundTrip?: boolean;
  /** Customers may fetch the tub themselves. */
  selfPickup?: boolean;
};

export type ExtraPriceType = "per_booking" | "per_day" | "per_unit";

export interface Extra {
  id: string;
  /** Company's own name for the extra, shown to customers as is. */
  name: string;
  priceType: ExtraPriceType;
  price: Money;
  mandatory?: boolean;
}

export interface ExtraSelection {
  id: string;
  /** Units, for `per_unit` extras only. Defaults to 1. */
  quantity?: number;
}

/** How the tub reaches the customer. `distanceKm` is calculated by the caller. */
export type Fulfilment = { type: "delivery"; distanceKm: number } | { type: "pickup" };

export interface QuoteRequest {
  start: LocalDate;
  /** Exclusive: a one-day rental ends the day after it starts. */
  end: LocalDate;
  fulfilment: Fulfilment;
  extras?: readonly ExtraSelection[];
}

export type LineKind = "rental_day" | "package" | "delivery" | "extra";

export type LabelKey =
  | "pricing.line.weekdayDay"
  | "pricing.line.weekendDay"
  | "pricing.line.holidayDay"
  | "pricing.line.extraDay"
  | "pricing.line.package"
  | "pricing.line.delivery"
  | "pricing.line.deliveryRoundTrip"
  | "pricing.line.pickup"
  | "pricing.line.extra";

export interface QuoteLine {
  kind: LineKind;
  /** Translated by the UI; `params` fill the message. */
  labelKey: LabelKey;
  params: Readonly<Record<string, string | number>>;
  quantity: number;
  unitAmount: Money;
  total: Money;
}

export interface Quote {
  /** Rental days or package first, then delivery, then extras. */
  lines: QuoteLine[];
  total: Money;
  /** Ids of the season, package, delivery and extra rules that affected the price. */
  appliedRuleIds: string[];
}

export type QuoteError =
  | { code: "INVALID_RANGE" }
  | { code: "MIN_LENGTH"; requiredDays: number }
  | { code: "INVALID_DISTANCE" }
  | { code: "OUT_OF_AREA"; maxKm: number }
  | { code: "PICKUP_NOT_AVAILABLE" }
  | { code: "UNKNOWN_EXTRA"; extraId: string }
  | { code: "INVALID_QUANTITY"; extraId: string };

export type QuoteErrorCode = QuoteError["code"];

export type QuoteResult = { ok: true; quote: Quote } | { ok: false; error: QuoteError };
