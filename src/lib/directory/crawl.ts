/** Content of the crawl files, from the public data. */
import type { Guide } from "@/lib/content/guides";
import { indexableGuidePages, indexableProductPages } from "@/lib/content/pages";
import { t } from "@/lib/i18n";
import { buildLlmsTxt, buildSitemaps, PATHS, type SitemapEntry } from "@/lib/seo";
import { placesWithCompanies } from "./places";
import { SITE } from "./site";
import type { DirectoryCompany } from "./types";

const STATIC_PATHS = [PATHS.home, PATHS.priceGuide, PATHS.ranking, PATHS.forCompanies, "/tingimused", "/privaatsus"];

/** `today` is used where nothing says when the page's data was last checked. */
export function sitemapXml(companies: DirectoryCompany[], today: string, guides?: readonly Guide[]): string {
  const latest = (list: DirectoryCompany[]) =>
    list.flatMap((company) => company.lastCheckedAt ?? []).sort().at(-1) ?? today;

  const entries: SitemapEntry[] = [
    ...STATIC_PATHS.map((url) => ({ url, lastmod: latest(companies) })),
    ...placesWithCompanies(companies).map(({ place, companies: serving }) => ({
      url: PATHS.place(place.slug),
      lastmod: latest(serving.map((ranked) => ranked.company)),
    })),
    ...companies.map((company) => ({ url: PATHS.company(company.slug), lastmod: latest([company]) })),
    ...indexableProductPages(companies).map((page) => ({ url: page.path, lastmod: latest(page.companies) })),
    ...indexableGuidePages(guides).map((page) => ({ url: page.path, lastmod: page.updated })),
  ];
  // Far below the 50,000 URLs at which this would become an index of several files.
  return buildSitemaps(entries, SITE.baseUrl)[0].xml;
}

export function llmsTxt(companies: DirectoryCompany[], guides?: readonly Guide[]): string {
  return buildLlmsTxt({
    baseUrl: SITE.baseUrl,
    siteName: SITE.siteName,
    summary: t("directory.footer.about"),
    towns: placesWithCompanies(companies).map(({ place, companies: serving }) => ({
      title: place.name,
      path: PATHS.place(place.slug),
      description: `Rendifirmasid: ${serving.length}`,
    })),
    priceGuide: {
      title: t("directory.guide.heading"),
      path: PATHS.priceGuide,
      description: "Avaldatud „alates“ hinnad toote kaupa.",
    },
    ranking: {
      title: t("directory.nav.ranking"),
      path: PATHS.ranking,
      description: "Vaikimisi järjestuse alused.",
    },
    sections: [
      {
        heading: "Tooted",
        links: indexableProductPages(companies).map(({ path, title, companies: offering }) => ({
          title,
          path,
          description: `Rendifirmasid: ${offering.length}`,
        })),
      },
      { heading: t("content.guides.heading"), links: indexableGuidePages(guides) },
      {
        heading: t("content.nav.forCompanies"),
        links: [
          {
            title: t("content.nav.forCompanies"),
            path: PATHS.forCompanies,
            description: "Tasuta kirje, järjestamine, lehe ülevõtmine, parandamine ja eemaldamine.",
          },
        ],
      },
    ],
  });
}
