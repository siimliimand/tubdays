/** Page paths (docs/02 §2.6) and the canonical and noindex rules. */

export const PATHS = {
  home: "/",
  search: "/otsi",
  priceGuide: "/tynni-rendi-hinnad",
  ranking: "/kuidas-jarjestame",
  place: (slug: string) => `/tynni-rent/${encodeURIComponent(slug)}`,
  company: (slug: string) => `/rendifirma/${encodeURIComponent(slug)}`,
  woodTub: "/puukyttega-tynn",
  electricTub: "/elektriline-mullivann",
  mobileSauna: "/haagissaun",
  forCompanies: "/firmadele",
  guides: "/juhend",
  guide: (slug: string) => `/juhend/${encodeURIComponent(slug)}`,
} as const;

/** Query parameters that only track where a visitor came from. Any other parameter is a filter. */
const TRACKING_PARAM = /^(utm_.*|gclid|fbclid|msclkid)$/i;

/** Only the path and query of `pathOrUrl` are used; the host always comes from `baseUrl`. */
function parse(pathOrUrl: string, baseUrl: string): URL {
  return new URL(pathOrUrl, baseUrl);
}

/** Absolute URL with a lowercase path, no query or fragment, and no trailing slash except on home. */
export function canonicalUrl(pathOrUrl: string, baseUrl: string): string {
  const path = parse(pathOrUrl, baseUrl)
    .pathname.toLowerCase()
    .replace(/\/{2,}/g, "/")
    .replace(/(?<=.)\/$/, "")
    // Percent escapes keep their usual uppercase form.
    .replace(/%[0-9a-f]{2}/g, (escape) => escape.toUpperCase());
  return new URL(baseUrl).origin + path;
}

/** True for search result pages and for any URL with filter parameters. */
export function isNoindexUrl(pathOrUrl: string, baseUrl: string): boolean {
  const url = parse(pathOrUrl, baseUrl);
  const path = url.pathname.toLowerCase();
  if (path === PATHS.search || path.startsWith(`${PATHS.search}/`)) return true;
  return [...url.searchParams.keys()].some((key) => !TRACKING_PARAM.test(key));
}

/**
 * `alternates.languages` for a page that exists in several languages, with Estonian as `x-default`.
 * Unused until there are other languages.
 */
export function hreflang(paths: { et: string } & Record<string, string>, baseUrl: string): Record<string, string> {
  const languages = Object.entries(paths).map(([language, path]) => [language, canonicalUrl(path, baseUrl)]);
  return { ...Object.fromEntries(languages), "x-default": canonicalUrl(paths.et, baseUrl) };
}
