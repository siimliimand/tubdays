import { canonicalUrl, isNoindexUrl } from "./url";

export const SITEMAP_MAX_URLS = 50_000;
export const SITEMAP_PATH = "/sitemap.xml";

export interface SitemapEntry {
  /** Path or URL of the page. */
  url: string;
  /** W3C date or date-time, e.g. `2027-03-01`. */
  lastmod: string;
  /** For pages that are `noindex` for a reason the URL doesn't show, such as a hidden company. */
  noindex?: boolean;
}

export interface SitemapFile {
  path: string;
  xml: string;
}

const XML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => XML_ESCAPES[char]);
}

function document(root: "urlset" | "sitemapindex", rows: string[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...rows,
    `</${root}>`,
    "",
  ].join("\n");
}

/**
 * The first file is always `/sitemap.xml`. With more than 50,000 URLs it is an index of
 * `/sitemap-1.xml`, `/sitemap-2.xml` and so on.
 */
export function buildSitemaps(entries: readonly SitemapEntry[], baseUrl: string): SitemapFile[] {
  const rows = entries
    .filter((entry) => !entry.noindex && !isNoindexUrl(entry.url, baseUrl))
    .map(({ url, lastmod }) => {
      const loc = escapeXml(canonicalUrl(url, baseUrl));
      return `  <url><loc>${loc}</loc><lastmod>${escapeXml(lastmod)}</lastmod></url>`;
    });

  if (rows.length <= SITEMAP_MAX_URLS) return [{ path: SITEMAP_PATH, xml: document("urlset", rows) }];

  const files = Array.from({ length: Math.ceil(rows.length / SITEMAP_MAX_URLS) }, (_, i) => ({
    path: `/sitemap-${i + 1}.xml`,
    xml: document("urlset", rows.slice(i * SITEMAP_MAX_URLS, (i + 1) * SITEMAP_MAX_URLS)),
  }));
  const index = files.map(({ path }) => `  <sitemap><loc>${escapeXml(canonicalUrl(path, baseUrl))}</loc></sitemap>`);
  return [{ path: SITEMAP_PATH, xml: document("sitemapindex", index) }, ...files];
}
