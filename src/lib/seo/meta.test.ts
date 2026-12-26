import { describe, expect, it } from "vitest";
import { DESCRIPTION_MAX, pageMeta, TITLE_MAX, truncate } from "./meta";
import { DEFAULT_AI_CRAWLERS, type SeoCompany, type SeoConfig } from "./types";

const config: SeoConfig = { baseUrl: "https://example.ee", siteName: "Portaal", aiCrawlers: DEFAULT_AI_CRAWLERS };
const tartu = { slug: "tartu", name: "Tartu", nameIn: "Tartus" };
const company: SeoCompany = { slug: "naidis", name: "Näidis Tünnid", priceStatus: "none" };

describe("truncate", () => {
  it.each([
    ["üks kaks kolm", 13, "üks kaks kolm"],
    ["üks kaks kolm", 12, "üks kaks…"],
    ["üks kaks kolm", 9, "üks kaks…"],
    ["üks kaks kolm", 8, "üks…"],
    ["üks – kaks", 7, "üks…"],
    ["pikksõnailmatühikuta", 6, "pikks…"],
  ])("%s to %i", (text, max, expected) => {
    expect(truncate(text, max)).toBe(expected);
  });
});

describe("pageMeta", () => {
  it("builds every kind within the length limits", () => {
    const all = [
      pageMeta("home", {}, config),
      pageMeta("search", {}, config),
      pageMeta("town", { place: tartu, companyCount: 7 }, config),
      pageMeta("county", { place: { slug: "saaremaa", name: "Saare maakond" }, companyCount: 0 }, config),
      pageMeta("company", { company }, config),
      pageMeta("priceGuide", {}, config),
      pageMeta("ranking", {}, config),
      pageMeta("legal", { path: "/tingimused", title: "Kasutustingimused", description: "Tingimused." }, config),
    ];
    for (const meta of all) {
      expect(meta.title.length).toBeLessThanOrEqual(TITLE_MAX);
      expect(meta.description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
      expect(meta.canonical.startsWith("https://example.ee/")).toBe(true);
    }
    expect(all.map((meta) => meta.canonical.replace(config.baseUrl, ""))).toEqual([
      "/",
      "/otsi",
      "/tynni-rent/tartu",
      "/tynni-rent/saaremaa",
      "/rendifirma/naidis",
      "/tynni-rendi-hinnad",
      "/kuidas-jarjestame",
      "/tingimused",
    ]);
  });

  it("writes a town title in Estonian", () => {
    expect(pageMeta("town", { place: tartu, companyCount: 7 }, config)).toMatchObject({
      title: "Tünni rent Tartus – 7 firmat | Portaal",
      description: "Piirkonda Tartu teenindab 7 rendifirmat. Võrdle kümblustünni rendi hindu, tarnet ja kontakte.",
      robots: "index, follow",
    });
  });

  it("uses the singular and a fallback without the inessive form", () => {
    const meta = pageMeta("town", { place: { slug: "elva", name: "Elva" }, companyCount: 1 }, config);
    expect(meta.title).toBe("Tünni rent – Elva – 1 firma | Portaal");
  });

  it("leaves the site name out when it doesn't fit", () => {
    const meta = pageMeta("priceGuide", {}, { ...config, siteName: "Kümblustünnide rendi portaal Eestis" });
    expect(meta.title).toBe("Tünni rendi hinnad Eestis");
  });

  it("truncates a long company name at a word", () => {
    const name = "Lõuna-Eesti Puuküttega Kümblustünnide ja Haagissaunade Rendikeskus OÜ";
    const { title } = pageMeta("company", { company: { ...company, name } }, config);
    expect(title).toBe("Lõuna-Eesti Puuküttega Kümblustünnide ja Haagissaunade…");
  });

  it("strips the query from the canonical", () => {
    const meta = pageMeta("town", { place: tartu, companyCount: 7, url: "/tynni-rent/tartu?utm_source=x" }, config);
    expect(meta).toMatchObject({ canonical: "https://example.ee/tynni-rent/tartu", robots: "index, follow" });
  });

  it("doesn't index search pages or filtered URLs", () => {
    expect(pageMeta("search", { url: "/otsi?asukoht=tartu" }, config).robots).toBe("noindex, follow");
    const filtered = pageMeta("town", { place: tartu, companyCount: 7, url: "/tynni-rent/tartu?tyyp=saun" }, config);
    expect(filtered.robots).toBe("noindex, follow");
  });

  it.each(["hidden", "removed"] as const)("doesn't index a %s company", (visibility) => {
    expect(pageMeta("company", { company: { ...company, visibility } }, config).robots).toBe("noindex, follow");
  });
});
