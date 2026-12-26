import { describe, expect, it } from "vitest";
import { fixtureCompany } from "@/lib/directory/fixtures";
import type { DirectoryCompany, RankedCompany } from "@/lib/directory/types";
import { localDate, type PriceDisplay } from "@/lib/pricing";
import { EMPTY_QUERY } from "./params";
import { searchResults, withAvailability, shownAmount } from "./results";

function ranked(slug: string, extra: Partial<RankedCompany> = {}, company: Partial<DirectoryCompany> = {}): RankedCompany {
  return {
    company: { slug, selfPickup: false, products: [], ...company } as DirectoryCompany,
    ...extra,
  };
}

const PRICES: Record<string, number> = { a: 9000, c: 5000, d: 9000 };
const priceOf = ({ slug }: DirectoryCompany): PriceDisplay =>
  slug in PRICES
    ? { kind: "from", amount: PRICES[slug], source: "https://x.test", checkedAt: localDate("2026-12-01") }
    : { kind: "ask", reason: "NO_PRICE" };

const slugs = (results: RankedCompany[]) => results.map((r) => r.company.slug);

const LIST = [
  ranked("a", { covered: true, distanceKm: 40 }, { products: [{ type: "sauna", name: "Saun" }] }),
  ranked("b", { covered: false, distanceKm: 5 }, { selfPickup: true }),
  ranked("c", { covered: true }, { selfPickup: true, products: [{ type: "wood_tub", name: "Tünn" }] }),
  ranked("d", { covered: false, distanceKm: 20 }),
];

describe("searchResults", () => {
  it("keeps the ranked order by default and adds the price", () => {
    const results = searchResults(LIST, EMPTY_QUERY, priceOf);
    expect(slugs(results)).toEqual(["a", "b", "c", "d"]);
    expect(results[1].price).toEqual({ kind: "ask", reason: "NO_PRICE" });
  });

  it("filters by product type, delivery and self pick-up, also combined", () => {
    const filtered = (query: Partial<typeof EMPTY_QUERY>) =>
      slugs(searchResults(LIST, { ...EMPTY_QUERY, ...query }, priceOf));
    expect(filtered({ type: "sauna" })).toEqual(["a"]);
    expect(filtered({ delivers: true })).toEqual(["a", "c"]);
    expect(filtered({ selfPickup: true })).toEqual(["b", "c"]);
    expect(filtered({ delivers: true, selfPickup: true })).toEqual(["c"]);
    expect(filtered({ type: "jacuzzi" })).toEqual([]);
  });

  it("sorts by price with unknown prices last and ties in ranked order", () => {
    expect(slugs(searchResults(LIST, { ...EMPTY_QUERY, sort: "price" }, priceOf))).toEqual(["c", "a", "d", "b"]);
  });

  it("sorts by distance with unknown distances last", () => {
    expect(slugs(searchResults(LIST, { ...EMPTY_QUERY, sort: "distance" }, priceOf))).toEqual(["b", "d", "a", "c"]);
  });

  it("does not reorder the input", () => {
    searchResults(LIST, { ...EMPTY_QUERY, sort: "price" }, priceOf);
    expect(slugs(LIST)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("shownAmount", () => {
  it("is the total of a calculated price and undefined when none is shown", () => {
    const quote = { lines: [], total: 12_000, appliedRuleIds: [] };
    expect(shownAmount({ kind: "estimate", quote })).toBe(12_000);
    expect(shownAmount({ kind: "exact", quote })).toBe(12_000);
    expect(shownAmount({ kind: "unavailable", reason: "OUT_OF_AREA" })).toBeUndefined();
  });
});

describe("withAvailability", () => {
  const results = searchResults(
    ["a", "b", "c"].map((slug) => ({ company: fixtureCompany(slug) })),
    EMPTY_QUERY,
    () => ({ kind: "ask" }) as never,
  );
  const known = new Map([
    ["a", "booked"],
    ["b", "free"],
  ] as const);

  it("labels every company, those without a calendar as unknown", () => {
    const { results: all, unknown } = withAvailability(results, known, false);
    expect(all.map((r) => r.availability)).toEqual(["booked", "free", "unknown"]);
    expect(unknown).toBe(0);
  });

  it("keeps only the free ones and counts the unknown", () => {
    const { results: free, unknown } = withAvailability(results, known, true);
    expect(free.map((r) => r.company.slug)).toEqual(["b"]);
    expect(unknown).toBe(1);
  });
});
