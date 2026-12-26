import { SITEMAP_PATH } from "./sitemap";
import type { SeoConfig } from "./types";
import { canonicalUrl } from "./url";

export const DISALLOWED_PATHS: readonly string[] = ["/admin", "/api/", "/go/", "/embed/", "/otsi"];

/**
 * A crawler with its own group ignores the `*` group, so every group repeats the disallowed paths.
 * They come before `Allow: /` for parsers that take the first match instead of the longest.
 */
export function buildRobotsTxt({ baseUrl, aiCrawlers }: Pick<SeoConfig, "baseUrl" | "aiCrawlers">): string {
  const groups = ["*", ...aiCrawlers].map((agent) =>
    [`User-agent: ${agent}`, ...DISALLOWED_PATHS.map((path) => `Disallow: ${path}`), "Allow: /"].join("\n"),
  );
  return [...groups, `Sitemap: ${canonicalUrl(SITEMAP_PATH, baseUrl)}`].join("\n\n") + "\n";
}
