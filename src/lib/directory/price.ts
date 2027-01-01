import { priceDisplay, type LocalDate, type PriceDisplay } from "@/lib/pricing";
import { isOfType, type SearchType } from "@/lib/search/constants";
import type { DirectoryCompany } from "./types";

/** The lowest public price that may still be shown, of one product type when given. */
export function priceFor(company: DirectoryCompany, now: LocalDate, type?: SearchType): PriceDisplay {
  // Confirmed "from" prices are already among `company.prices`, shown by the same rules as public ones.
  const priceStatus = company.priceStatus === "confirmed" ? "public_from" : company.priceStatus;
  const prices = company.prices
    .filter((price) => isOfType(price.productType, type))
    .sort((a, b) => a.amount - b.amount);

  let result = priceDisplay({ priceStatus }, {}, now);
  for (const publicPrice of prices) {
    result = priceDisplay({ priceStatus, publicPrice }, {}, now);
    if (result.kind === "from") break;
  }
  return result;
}
