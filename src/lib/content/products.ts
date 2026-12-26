/** Which companies and prices a product type page shows. */
import type { ProductType } from "@/lib/db/validation";
import { priceFor } from "@/lib/directory/price";
import { rankCompanies } from "@/lib/directory/rank";
import type { DirectoryCompany, RankedCompany } from "@/lib/directory/types";
import type { LocalDate, PriceDisplay } from "@/lib/pricing";

/** The keys are those of `PATHS`. */
export const PRODUCT_PAGE_TYPES = {
  woodTub: ["wood_tub"],
  electricTub: ["electric_tub", "jacuzzi"],
  mobileSauna: ["sauna", "combo"],
} as const satisfies Record<string, readonly ProductType[]>;

export type ProductPageKey = keyof typeof PRODUCT_PAGE_TYPES;

export const PRODUCT_PAGE_KEYS = Object.keys(PRODUCT_PAGE_TYPES) as ProductPageKey[];

/** With fewer companies a range would describe them, not the market; as in the price guide. */
export const MIN_PRICED_COMPANIES = 3;

/** Companies offering the page's kind of product, in the published ranking order. */
export function companiesOffering(companies: DirectoryCompany[], page: ProductPageKey): RankedCompany[] {
  const types: readonly ProductType[] = PRODUCT_PAGE_TYPES[page];
  return rankCompanies(companies.filter((company) => company.products.some((product) => types.includes(product.type))));
}

/** The company's lowest current price for the page's products. A price of its other products never stands in. */
export function productPagePrice(company: DirectoryCompany, now: LocalDate, page: ProductPageKey): PriceDisplay {
  const prices = PRODUCT_PAGE_TYPES[page].map((type) => priceFor(company, now, type));
  const from = prices.flatMap((price) => (price.kind === "from" ? [price] : [])).sort((a, b) => a.amount - b.amount);
  return from[0] ?? prices[0];
}

export interface PriceRange {
  companies: number;
  min: number;
  max: number;
}

/** Lowest and highest of the companies' current "from" prices, in cents. */
export function priceRange(
  companies: DirectoryCompany[],
  now: LocalDate,
  page: ProductPageKey,
): PriceRange | undefined {
  const amounts = companies.flatMap((company) => {
    const price = productPagePrice(company, now, page);
    return price.kind === "from" ? [price.amount] : [];
  });
  if (amounts.length < MIN_PRICED_COMPANIES) return undefined;
  return { companies: amounts.length, min: Math.min(...amounts), max: Math.max(...amounts) };
}
