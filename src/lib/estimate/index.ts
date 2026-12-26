/** Estimated totals from the prices a company confirmed; see the add-price-estimates design. */
import type { DirectoryCompany } from "@/lib/directory/types";
import type { LocalDate } from "@/lib/pricing";
import type { SearchQuery } from "@/lib/search/params";

export interface CardEstimate {
  /** The company page with the calculator prefilled. */
  href: string;
}

/** By company slug; companies without confirmed prices have no entry. */
export function estimatesFor(
  _companies: readonly DirectoryCompany[],
  _query: SearchQuery,
  _now: LocalDate,
): Map<string, CardEstimate> {
  return new Map();
}
