import { townPageJsonLd, type BreadcrumbListLd, type GraphLd } from "@/lib/seo/jsonld";
import type { SeoFaq } from "@/lib/seo/types";
import { canonicalUrl, PATHS } from "@/lib/seo/url";

export interface Crumb {
  name: string;
  path: string;
}

/** `trail` is what follows the home page, ending with the page itself. */
export function breadcrumbLd(trail: readonly Crumb[], baseUrl: string): BreadcrumbListLd {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Avaleht", path: PATHS.home }, ...trail].map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: canonicalUrl(path, baseUrl),
    })),
  };
}

/** A product page is a town page with another breadcrumb: the same company list and FAQ. */
export function productPageJsonLd(
  page: Crumb,
  companies: readonly { slug: string }[],
  faqs: readonly SeoFaq[],
  baseUrl: string,
): GraphLd {
  const graph = townPageJsonLd({ slug: "", name: page.name }, companies, faqs, baseUrl);
  // The first node is the town's breadcrumb.
  return { ...graph, "@graph": [breadcrumbLd([page], baseUrl), ...graph["@graph"].slice(1)] };
}
