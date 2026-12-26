import type { Extra, LocalDate, Money, PricingProduct } from "./types";

/**
 * The lowest 1-day rental price: base prices, seasons that haven't ended by `now` (today in
 * Europe/Tallinn) and 1-day packages, plus mandatory per-booking extras. Delivery and all other
 * extras are left out.
 */
export function fromPrice(product: PricingProduct, extras: readonly Extra[], now: LocalDate): Money {
  const dayPrices = [
    product.prices,
    ...(product.seasons ?? []).filter((season) => season.range.to >= now).map((season) => season.prices),
  ].flatMap(({ weekday, weekend, holiday }) => [weekday, weekend, holiday]);
  const packagePrices = (product.packages ?? []).filter((pkg) => pkg.length === 1).map((pkg) => pkg.price);

  const rental = Math.min(...[...dayPrices, ...packagePrices].filter((price) => price !== undefined));
  const mandatory = extras
    .filter((extra) => extra.mandatory && extra.priceType === "per_booking")
    .reduce((sum, extra) => sum + extra.price, 0);
  return rental + mandatory;
}
