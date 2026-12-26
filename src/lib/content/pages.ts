/** The content pages that belong in the sitemap and `llms.txt`: only indexable ones. */
import { PRODUCT_TEXTS } from "@/content/products";
import type { DirectoryCompany } from "@/lib/directory/types";
import { PATHS } from "@/lib/seo/url";
import { publishedGuides, type Guide } from "./guides";
import type { ContentPage } from "./metadata";
import { companiesOffering, PRODUCT_PAGE_KEYS } from "./products";

export const GUIDES_PAGE: ContentPage = {
  path: PATHS.guides,
  title: "Juhendid tünni rentimiseks",
  description: "Juhendid kümblustünni rentimiseks: kütmine, suurus, koha ettevalmistamine ja pühad.",
};

/** A product page without companies is left out. */
export function indexableProductPages(companies: DirectoryCompany[]) {
  return PRODUCT_PAGE_KEYS.flatMap((page) => {
    const offering = companiesOffering(companies, page).map((ranked) => ranked.company);
    if (offering.length === 0) return [];
    const { heading, description } = PRODUCT_TEXTS[page];
    return [{ path: PATHS[page], title: heading, description, companies: offering }];
  });
}

/** The published guides and, when there is at least one, their list page. */
export function indexableGuidePages(guides?: readonly Guide[]): (ContentPage & { updated: string })[] {
  const published = publishedGuides(guides);
  if (published.length === 0) return [];
  const newest = published.map((guide) => guide.updated).sort().at(-1)!;
  return [
    { ...GUIDES_PAGE, updated: newest },
    ...published.map(({ slug, title, description, updated }) => ({
      path: PATHS.guide(slug),
      title,
      description,
      updated,
    })),
  ];
}
