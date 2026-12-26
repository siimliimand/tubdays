import { describe, expect, it } from "vitest";
import { fixtureCompany } from "@/lib/directory/fixtures";
import type { ProductType } from "@/lib/db/validation";
import { parseLocalDate } from "@/lib/pricing";
import { productMetadata } from "./metadata";
import { companiesOffering, priceRange, productPagePrice } from "./products";

const now = parseLocalDate("2027-08-01")!;

function company(slug: string, prices: [ProductType, number][], checkedAt = "2027-07-01") {
  return fixtureCompany(slug, {
    priceStatus: "public_from",
    products: prices.map(([type]) => ({ type, name: type })),
    prices: prices.map(([productType, amount]) => ({
      productType,
      amount,
      source: "https://example.invalid",
      checkedAt: parseLocalDate(checkedAt)!,
    })),
  });
}

const slugs = (ranked: ReturnType<typeof companiesOffering>) => ranked.map((r) => r.company.slug);

describe("companiesOffering", () => {
  const companies = [
    company("electric", [["electric_tub", 9000]]),
    company("jacuzzi", [["jacuzzi", 9000]]),
    company("sauna", [["sauna", 9000]]),
    company("combo", [["combo", 9000]]),
    company("wood", [["wood_tub", 9000]]),
    company("other", [["other", 9000]]),
  ];

  it("groups the product types into pages", () => {
    expect(slugs(companiesOffering(companies, "woodTub"))).toEqual(["wood"]);
    expect(slugs(companiesOffering(companies, "electricTub"))).toEqual(["electric", "jacuzzi"]);
    expect(slugs(companiesOffering(companies, "mobileSauna"))).toEqual(["combo", "sauna"]);
  });

  it("keeps the published ranking order", () => {
    const verified = { ...company("z", [["sauna", 9000]]), verified: true };
    expect(slugs(companiesOffering([company("a", [["sauna", 1000]]), verified], "mobileSauna"))).toEqual(["z", "a"]);
  });
});

describe("productPagePrice", () => {
  it("takes the lowest price among the page's types only", () => {
    const mixed = company("a", [
      ["wood_tub", 100],
      ["jacuzzi", 9000],
      ["electric_tub", 12000],
    ]);
    expect(productPagePrice(mixed, now, "electricTub")).toMatchObject({ kind: "from", amount: 9000 });
  });

  it("asks when only other products have a price", () => {
    const mixed = company("a", [["wood_tub", 100]]);
    expect(productPagePrice(mixed, now, "mobileSauna").kind).toBe("ask");
  });
});

describe("priceRange", () => {
  const sauna = (slug: string, amount: number) => company(slug, [["sauna", amount]]);

  it("shows nothing with two current prices", () => {
    const stale = company("c", [["sauna", 100]], "2026-01-01");
    expect(priceRange([sauna("a", 9000), sauna("b", 10000), stale], now, "mobileSauna")).toBeUndefined();
  });

  it("counts companies, not prices", () => {
    const two = company("a", [
      ["sauna", 9000],
      ["combo", 20000],
    ]);
    expect(priceRange([two, sauna("b", 15000), sauna("c", 10000)], now, "mobileSauna")).toEqual({
      companies: 3,
      min: 9000,
      max: 15000,
    });
  });
});

describe("productMetadata", () => {
  it("indexes a page with companies under its own title and canonical URL", () => {
    const metadata = productMetadata("mobileSauna", [company("a", [["sauna", 9000]])]);
    expect(metadata.robots).toBe("index, follow");
    expect(metadata.title).toContain("Haagissauna rent");
    expect(metadata.alternates?.canonical).toBe("https://tubdays.com/haagissaun");
  });

  it("does not index a page without companies", () => {
    expect(productMetadata("woodTub", []).robots).toBe("noindex, follow");
  });
});
