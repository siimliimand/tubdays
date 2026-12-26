/** What a company's page still lacks, and how old its oldest price is. */
import type { CompanyDetail } from "@/lib/admin/queries";
import { diffDays, PRICE_STALE_DAYS, type LocalDate } from "@/lib/pricing";

export const PAGE_PARTS = ["description", "phone", "email", "website", "products", "price", "area", "delivery", "photo"] as const;
export type PagePart = (typeof PAGE_PARTS)[number];

/** Prices of withdrawn products aren't shown, so they neither count nor need confirming. */
export function shownPrices({ products, prices }: Pick<CompanyDetail, "products" | "prices">) {
  const active = new Set(products.filter((p) => p.active).map((p) => p.id));
  return prices.filter((p) => p.productId === null || active.has(p.productId));
}

/** `rateDates` are when the confirmed rates of active products were confirmed. */
export function oldestPriceAge(
  detail: Pick<CompanyDetail, "products" | "prices">,
  today: LocalDate,
  rateDates: readonly string[] = [],
): number | null {
  const dates = [...shownPrices(detail).map((p) => p.checkedAt), ...rateDates];
  const ages = dates.map((date) => diffDays(date as LocalDate, today));
  return ages.length ? Math.max(...ages) : null;
}

export function missingParts(
  detail: CompanyDetail,
  today: LocalDate,
  hasPhoto: boolean,
  rateDates: readonly string[] = [],
): PagePart[] {
  const { company, products, areas, delivery } = detail;
  const has: Record<PagePart, boolean> = {
    description: Boolean(company.description),
    phone: Boolean(company.phone),
    email: Boolean(company.email),
    website: Boolean(company.website),
    products: products.some((p) => p.active),
    // A price older than this is hidden from visitors.
    price: [...shownPrices(detail).map((p) => p.checkedAt), ...rateDates].some(
      (date) => diffDays(date as LocalDate, today) <= PRICE_STALE_DAYS,
    ),
    area: areas.length > 0,
    delivery: Boolean(delivery),
    photo: hasPhoto,
  };
  return PAGE_PARTS.filter((part) => !has[part]);
}
