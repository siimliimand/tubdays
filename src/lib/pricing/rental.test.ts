import { describe, expect, it } from "vitest";
import { eachDay, localDate } from "./dates";
import { dailyPrice, rentalPrice, unmetMinLength } from "./rental";
import type { PricingProduct } from "./types";

const d = localDate;
const days = (start: string, end: string) => eachDay(d(start), d(end));
const product = (overrides: Partial<PricingProduct> = {}): PricingProduct => ({
  id: "tub",
  prices: { weekday: 10_000 },
  ...overrides,
});
const amounts = (p: PricingProduct, start: string, end: string) =>
  rentalPrice(p, days(start, end)).lines.map((l) => l.total);

describe("daily price", () => {
  const tiered = product({ prices: { weekday: 9_000, weekend: 12_000, holiday: 14_000 } });

  it("uses the price of the day class", () => {
    expect(dailyPrice(tiered, d("2027-06-07")).amount).toBe(9_000);
    expect(dailyPrice(tiered, d("2027-06-12")).amount).toBe(12_000);
    expect(dailyPrice(tiered, d("2027-06-24")).amount).toBe(14_000);
  });

  it("falls back from weekend to weekday", () => {
    expect(dailyPrice(product({ prices: { weekday: 9_000 } }), d("2027-06-12")).amount).toBe(9_000);
  });

  it("falls back from holiday to weekend, then weekday", () => {
    expect(dailyPrice(product({ prices: { weekday: 9_000, weekend: 12_000 } }), d("2027-06-24")).amount).toBe(12_000);
    expect(dailyPrice(product({ prices: { weekday: 9_000 } }), d("2027-06-24")).amount).toBe(9_000);
  });

  const christmas = { id: "xmas", range: { from: d("2027-12-01"), to: d("2028-01-06") }, prices: { weekend: 15_000 } };

  it("uses a season price for the day class", () => {
    const p = product({ prices: { weekday: 9_000, weekend: 12_000 }, seasons: [christmas] });
    expect(dailyPrice(p, d("2027-12-18"))).toEqual({ amount: 15_000, seasonId: "xmas" });
    // A Monday: the season says nothing about weekdays.
    expect(dailyPrice(p, d("2027-12-20"))).toEqual({ amount: 9_000 });
  });

  it("includes both ends of a season range", () => {
    const p = product({ seasons: [{ ...christmas, prices: { weekday: 1, weekend: 1, holiday: 1 } }] });
    expect(dailyPrice(p, d("2027-11-30")).amount).toBe(10_000);
    expect(dailyPrice(p, d("2027-12-01")).amount).toBe(1);
    expect(dailyPrice(p, d("2028-01-06")).amount).toBe(1);
    expect(dailyPrice(p, d("2028-01-07")).amount).toBe(10_000);
  });

  it("lets a base holiday price beat a season weekend price", () => {
    const p = product({ prices: { weekday: 9_000, holiday: 20_000 }, seasons: [christmas] });
    expect(dailyPrice(p, d("2027-12-25")).amount).toBe(20_000);
  });

  it("applies the season weekend price to a holiday that has no holiday price", () => {
    const p = product({ prices: { weekday: 9_000, weekend: 12_000 }, seasons: [christmas] });
    expect(dailyPrice(p, d("2027-12-25")).amount).toBe(15_000);
  });

  it("prefers the shortest season, then the first listed", () => {
    const eve = { id: "eve", range: { from: d("2027-12-31"), to: d("2027-12-31") }, prices: { weekend: 30_000 } };
    expect(dailyPrice(product({ seasons: [christmas, eve] }), d("2027-12-31")).seasonId).toBe("eve");
    const twin = { ...christmas, id: "twin" };
    expect(dailyPrice(product({ seasons: [christmas, twin] }), d("2027-12-18")).seasonId).toBe("xmas");
  });
});

describe("extra days", () => {
  const p = product({ extraDay: 5_000 });

  it("charges the normal price first and the extra-day price after it", () => {
    // Monday to Wednesday.
    expect(amounts(p, "2027-06-07", "2027-06-10")).toEqual([10_000, 5_000, 5_000]);
  });

  it("charges holidays at the extra-day price by default", () => {
    const holiday = product({ prices: { weekday: 10_000, holiday: 20_000 }, extraDay: 5_000 });
    expect(amounts(holiday, "2027-06-22", "2027-06-25")).toEqual([10_000, 5_000, 5_000]);
  });

  it("keeps the holiday price when holidayOverridesExtraDay is set", () => {
    const holiday = product({
      prices: { weekday: 10_000, holiday: 20_000 },
      extraDay: 5_000,
      holidayOverridesExtraDay: true,
    });
    expect(amounts(holiday, "2027-06-22", "2027-06-26")).toEqual([10_000, 20_000, 20_000, 5_000]);
  });
});

describe("packages", () => {
  const weekend = { id: "pkg", name: "Weekend", startDay: 5 as const, length: 2, price: 18_000 };
  const p = product({ prices: { weekday: 9_000, weekend: 10_500 }, packages: [weekend] });

  it("uses a cheaper package and labels it", () => {
    expect(rentalPrice(p, days("2027-06-11", "2027-06-13"))).toEqual({
      lines: [
        {
          kind: "package",
          labelKey: "pricing.line.package",
          params: { name: "Weekend", days: 2 },
          quantity: 1,
          unitAmount: 18_000,
          total: 18_000,
        },
      ],
      ruleIds: ["pkg"],
    });
  });

  it("keeps day-by-day pricing when it is cheaper", () => {
    const expensive = { ...p, packages: [{ ...weekend, price: 25_000 }] };
    expect(amounts(expensive, "2027-06-11", "2027-06-13")).toEqual([10_500, 10_500]);
  });

  it("uses the package when both cost the same", () => {
    const equal = { ...p, packages: [{ ...weekend, price: 21_000 }] };
    expect(rentalPrice(equal, days("2027-06-11", "2027-06-13")).ruleIds).toEqual(["pkg"]);
  });

  it("picks the cheapest of several matching packages", () => {
    const two = { ...p, packages: [weekend, { ...weekend, id: "cheaper", price: 17_000 }] };
    expect(amounts(two, "2027-06-11", "2027-06-13")).toEqual([17_000]);
  });

  it.each([
    ["starts on another day", "2027-06-12", "2027-06-14"],
    ["is shorter", "2027-06-11", "2027-06-12"],
    ["is longer", "2027-06-11", "2027-06-14"],
  ])("ignores a package when the rental %s", (_, start, end) => {
    expect(rentalPrice(p, days(start, end)).lines.every((l) => l.kind === "rental_day")).toBe(true);
  });
});

describe("minimum length", () => {
  const jaanipaev = { id: "jaan", days: 2, range: { from: d("2027-06-23"), to: d("2027-06-24") } };

  it("requires the minimum for a rental touching the range", () => {
    const p = product({ minLengths: [jaanipaev] });
    expect(unmetMinLength(p, days("2027-06-23", "2027-06-24"))).toBe(2);
    expect(unmetMinLength(p, days("2027-06-24", "2027-06-25"))).toBe(2);
    expect(unmetMinLength(p, days("2027-06-23", "2027-06-25"))).toBeNull();
  });

  it("ignores rentals outside the range", () => {
    const p = product({ minLengths: [jaanipaev] });
    expect(unmetMinLength(p, days("2027-06-22", "2027-06-23"))).toBeNull();
    expect(unmetMinLength(p, days("2027-06-25", "2027-06-26"))).toBeNull();
  });

  it("applies a global minimum and reports the strictest one", () => {
    const p = product({ minLengths: [{ id: "all", days: 3 }, jaanipaev] });
    expect(unmetMinLength(p, days("2027-07-01", "2027-07-03"))).toBe(3);
    expect(unmetMinLength(p, days("2027-06-23", "2027-06-24"))).toBe(3);
  });
});
