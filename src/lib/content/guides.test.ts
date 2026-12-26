import { describe, expect, it } from "vitest";
import { GUIDES } from "@/content/guides";
import { PRODUCT_TEXTS } from "@/content/products";
import { llmsTxt, sitemapXml } from "@/lib/directory/crawl";
import { DESCRIPTION_MAX } from "@/lib/seo/meta";
import { findGuide, publishedGuides, type Guide } from "./guides";
import { GUIDES_PAGE, indexableGuidePages } from "./pages";

const guide = (slug: string, published: boolean): Guide => ({
  slug,
  title: `Juhend ${slug}`,
  description: "Kirjeldus",
  published,
  updated: "2027-03-01",
  body: [],
});
const both = [guide("avalik", true), guide("mustand", false)];

describe("the published rule", () => {
  it("lists published guides only", () => {
    expect(publishedGuides(both).map((g) => g.slug)).toEqual(["avalik"]);
    expect(indexableGuidePages(both).map((page) => page.path)).toEqual(["/juhend", "/juhend/avalik"]);
    expect(indexableGuidePages([guide("mustand", false)])).toEqual([]);
  });

  it("finds drafts by address and nothing for an unknown one", () => {
    expect(findGuide("mustand", both)).toBeDefined();
    expect(findGuide("puudub", both)).toBeUndefined();
  });

  it("puts only published guides in the sitemap and llms.txt", () => {
    for (const text of [sitemapXml([], "2027-04-01", both), llmsTxt([], both)]) {
      expect(text).toContain("https://tubdays.com/juhend/avalik");
      expect(text).toMatch(/https:\/\/tubdays\.com\/juhend[<)]/);
      expect(text).not.toContain("mustand");
    }
  });
});

describe("content files", () => {
  it("have unique URL-safe addresses", () => {
    const slugs = GUIDES.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9-]+$/);
  });

  it("have descriptions that are not cut off", () => {
    for (const { description } of [...GUIDES, ...Object.values(PRODUCT_TEXTS), GUIDES_PAGE]) {
      expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
  });

  // Publishing a guide with an unfilled fact would put the note to the owner on a public page.
  it("publish no guide with a gap left in it", () => {
    expect(publishedGuides().filter((g) => g.body.some((block) => "gap" in block))).toEqual([]);
  });
});
