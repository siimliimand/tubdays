import { describe, expect, it } from "vitest";
import { parseLocalDate } from "@/lib/pricing";
import { fixtureCompany } from "./fixtures";
import { priceSummaries } from "./guide";

const now = parseLocalDate("2027-08-01")!;
const sauna = (slug: string, amount: number) =>
  fixtureCompany(slug, {
    priceStatus: "public_from",
    prices: [
      { productType: "sauna", amount, source: "https://example.invalid", checkedAt: parseLocalDate("2027-07-01")! },
    ],
  });

describe("priceSummaries", () => {
  it("shows nothing for a type with only two prices", () => {
    expect(priceSummaries([sauna("a", 9000), sauna("b", 10000)], now)).toEqual([]);
  });

  it("summarises a type with three or more", () => {
    const companies = [sauna("a", 9000), sauna("b", 15000), sauna("c", 10000), sauna("d", 12000)];
    expect(priceSummaries(companies, now)).toEqual([
      { type: "sauna", companies: 4, min: 9000, median: 11000, max: 15000 },
    ]);
  });
});
