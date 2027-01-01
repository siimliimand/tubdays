/** Estimated totals from the prices a company confirmed; see the add-price-estimates design. */
import type { DirectoryCompany } from "@/lib/directory/types";
import type { LocalDate } from "@/lib/pricing";
import type { SearchQuery } from "@/lib/search/params";
import { cheapest, defaultMode, estimateProducts, type Mode, type ProductEstimate } from "./calculate";

export interface CardEstimate extends ProductEstimate {
  mode: Mode;
}

/** By company slug; companies without fresh confirmed prices have no entry. */
export function estimatesFor(
  companies: readonly DirectoryCompany[],
  query: SearchQuery,
  now: LocalDate,
): Map<string, CardEstimate> {
  return new Map(
    companies.flatMap((company) => {
      const mode = defaultMode(company, query);
      const request = { from: query.date, to: query.until, mode, point: query.point };
      const found = cheapest(estimateProducts(company, request, now, query.type));
      return found ? [[company.slug, { ...found, mode }] as const] : [];
    }),
  );
}
