import { describe, expect, it } from "vitest";
import { buildSitemaps, SITEMAP_MAX_URLS } from "./sitemap";

const base = "https://example.ee";
const lastmod = "2027-03-01";
const many = (count: number) => Array.from({ length: count }, (_, i) => ({ url: `/rendifirma/${i}`, lastmod }));
const countUrls = (xml: string) => xml.split("<url>").length - 1;

describe("buildSitemaps", () => {
  it("writes loc and lastmod", () => {
    expect(buildSitemaps([{ url: "/tynni-rent/tartu", lastmod }], base)).toEqual([
      {
        path: "/sitemap.xml",
        xml: [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          "  <url><loc>https://example.ee/tynni-rent/tartu</loc><lastmod>2027-03-01</lastmod></url>",
          "</urlset>",
          "",
        ].join("\n"),
      },
    ]);
  });

  it("escapes XML", () => {
    const [{ xml }] = buildSitemaps([{ url: "/rendifirma/a&b's", lastmod }], base);
    expect(xml).toContain("<loc>https://example.ee/rendifirma/a&amp;b&apos;s</loc>");
  });

  it("leaves out noindex pages", () => {
    const entries = [
      { url: "/otsi", lastmod },
      { url: "/tynni-rent/tartu?tyyp=saun", lastmod },
      { url: "/rendifirma/peidus", lastmod, noindex: true },
      { url: "/", lastmod },
    ];
    const [{ xml }] = buildSitemaps(entries, base);
    expect(countUrls(xml)).toBe(1);
    expect(xml).toContain("<loc>https://example.ee/</loc>");
  });

  it("keeps 50,000 URLs in one file", () => {
    expect(buildSitemaps(many(SITEMAP_MAX_URLS), base)).toHaveLength(1);
  });

  it("splits into files with an index above that", () => {
    const [index, first, second, ...rest] = buildSitemaps(many(SITEMAP_MAX_URLS + 1), base);
    expect(rest).toEqual([]);
    expect(index.path).toBe("/sitemap.xml");
    expect(index.xml).toContain("<sitemapindex");
    expect(index.xml).toContain("<loc>https://example.ee/sitemap-1.xml</loc>");
    expect(index.xml).toContain("<loc>https://example.ee/sitemap-2.xml</loc>");
    expect([first.path, countUrls(first.xml)]).toEqual(["/sitemap-1.xml", SITEMAP_MAX_URLS]);
    expect([second.path, countUrls(second.xml)]).toEqual(["/sitemap-2.xml", 1]);
  });
});
