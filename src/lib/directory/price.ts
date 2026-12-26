import type { ProductType } from "@/lib/db/validation";
import { priceDisplay, type LocalDate, type PriceDisplay } from "@/lib/pricing";
import type { DirectoryCompany } from "./types";

/** The lowest public price that may still be shown, of one product type when given. */
export function priceFor(company: DirectoryCompany, now: LocalDate, type?: ProductType): PriceDisplay {
  const { priceStatus } = company;
  const prices = company.prices
    .filter((price) => !type || price.productType === type)
    .sort((a, b) => a.amount - b.amount);

  let result = priceDisplay({ priceStatus }, {}, now);
  for (const publicPrice of prices) {
    result = priceDisplay({ priceStatus, publicPrice }, {}, now);
    if (result.kind === "from") break;
  }
  return result;
}
