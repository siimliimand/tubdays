/** Figures of the price guide, from current public "from" prices. */
import { PRODUCT_TYPES, type ProductType } from "@/lib/db/validation";
import type { LocalDate } from "@/lib/pricing";
import { priceFor } from "./price";
import type { DirectoryCompany } from "./types";

/** With fewer companies the figures would describe them, not the market. */
export const MIN_COMPANIES = 3;

export interface PriceSummary {
  type: ProductType;
  companies: number;
  min: number;
  median: number;
  max: number;
}

export function priceSummaries(companies: DirectoryCompany[], now: LocalDate): PriceSummary[] {
  return PRODUCT_TYPES.flatMap((type) => {
    const amounts = companies
      .flatMap((company) => {
        const price = priceFor(company, now, type);
        return price.kind === "from" ? [price.amount] : [];
      })
      .sort((a, b) => a - b);
    if (amounts.length < MIN_COMPANIES) return [];
    const middle = amounts.length / 2;
    const median = Math.round((amounts[Math.floor(middle)] + amounts[Math.ceil(middle) - 1]) / 2);
    return [{ type, companies: amounts.length, min: amounts[0], median, max: amounts[amounts.length - 1] }];
  });
}
