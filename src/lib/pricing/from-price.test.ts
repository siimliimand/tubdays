import { describe, expect, it } from "vitest";
import { localDate } from "./dates";
import { fromPrice } from "./from-price";
import type { Extra, PricingProduct } from "./types";

const d = localDate;
const now = d("2027-03-01");
const product: PricingProduct = { id: "tub", prices: { weekday: 9_000, weekend: 12_000 } };
const season = (from: string, to: string, weekday: number) => ({
  id: from,
  range: { from: d(from), to: d(to) },
  prices: { weekday },
});

describe("fromPrice", () => {
  it("takes the lowest day price and ignores optional extras", () => {
    const lights: Extra = { id: "lights", name: "Lights", priceType: "per_booking", price: 1_000 };
    expect(fromPrice(product, [lights], now)).toBe(9_000);
  });

  it("includes mandatory per-booking extras only", () => {
    const extras: Extra[] = [
      { id: "clean", name: "Cleaning", priceType: "per_booking", price: 1_500, mandatory: true },
      { id: "wood", name: "Firewood", priceType: "per_day", price: 500, mandatory: true },
    ];
    expect(fromPrice(product, extras, now)).toBe(10_500);
  });

  it("counts seasons that are running or still ahead, not ended ones", () => {
    const withSeasons = (...seasons: ReturnType<typeof season>[]) => fromPrice({ ...product, seasons }, [], now);
    expect(withSeasons(season("2027-02-01", "2027-03-01", 7_000))).toBe(7_000);
    expect(withSeasons(season("2027-11-01", "2027-11-30", 8_000))).toBe(8_000);
    expect(withSeasons(season("2027-01-01", "2027-02-28", 5_000))).toBe(9_000);
  });

  it("counts 1-day packages but not longer ones", () => {
    const packages = [
      { id: "a", name: "Monday", startDay: 1 as const, length: 1, price: 6_000 },
      { id: "b", name: "Weekend", startDay: 5 as const, length: 2, price: 4_000 },
    ];
    expect(fromPrice({ ...product, packages }, [], now)).toBe(6_000);
  });
});
