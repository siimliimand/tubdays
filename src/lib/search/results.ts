/** Filtering and sorting of an already ranked list. Best match is the input order (`rankCompanies`). */
import type { Availability } from "@/lib/calendar/types";
import type { DirectoryCompany, RankedCompany } from "@/lib/directory/types";
import type { PriceDisplay } from "@/lib/pricing";
import { isOfType } from "./constants";
import type { SearchQuery } from "./params";

export interface SearchResult extends RankedCompany {
  price: PriceDisplay;
}

/** The amount a price sort compares; undefined when no price is shown. */
export function shownAmount(price: PriceDisplay): number | undefined {
  switch (price.kind) {
    case "from":
      return price.amount;
    case "estimate":
    case "exact":
      return price.quote.total;
    default:
      return undefined;
  }
}

/** Ascending, unknown values last. Equal values keep their order. */
function byValue<T>(value: (item: T) => number | undefined) {
  return (a: T, b: T) => {
    const [x, y] = [value(a) ?? Infinity, value(b) ?? Infinity];
    return x === y ? 0 : x - y;
  };
}

export function searchResults(
  ranked: readonly RankedCompany[],
  query: SearchQuery,
  priceOf: (company: DirectoryCompany) => PriceDisplay,
): SearchResult[] {
  const results = ranked
    .filter(
      ({ company, covered }) =>
        (!query.type || company.products.some((product) => isOfType(product.type, query.type))) &&
        (!query.delivers || covered === true) &&
        (!query.selfPickup || company.selfPickup),
    )
    .map((entry) => ({ ...entry, price: priceOf(entry.company) }));

  if (query.sort === "price") results.sort(byValue((r) => shownAmount(r.price)));
  if (query.sort === "distance") results.sort(byValue((r) => r.distanceKm));
  return results;
}

/**
 * Adds each company's availability for the chosen days. With `onlyFree`, booked and unknown ones
 * are left out and `unknown` says how many of the left out are not known.
 */
export function withAvailability(
  results: readonly SearchResult[],
  availability: ReadonlyMap<string, Availability>,
  onlyFree: boolean,
): { results: (SearchResult & { availability: Availability })[]; unknown: number } {
  const all = results.map((result) => ({
    ...result,
    availability: availability.get(result.company.slug) ?? ("unknown" as const),
  }));
  if (!onlyFree) return { results: all, unknown: 0 };
  return {
    results: all.filter((result) => result.availability === "free"),
    unknown: all.filter((result) => result.availability === "unknown").length,
  };
}
