import { describe, expect, it } from "vitest";
import { addDays, localDate } from "./dates";
import { quote } from "./quote";
import type { DeliveryRule, Extra, PricingProduct, QuoteRequest, Weekday } from "./types";

const d = localDate;

const product: PricingProduct = {
  id: "tub",
  prices: { weekday: 10_000, weekend: 12_000 },
  seasons: [{ id: "summer", range: { from: d("2027-06-01"), to: d("2027-08-31") }, prices: { weekend: 15_000 } }],
};
const delivery: DeliveryRule = { id: "km", type: "per_km", perKm: 100, freeKm: 10, selfPickup: true };
const extras: Extra[] = [{ id: "wood", name: "Firewood", priceType: "per_day", price: 500, mandatory: true }];
const request: QuoteRequest = {
  start: d("2027-06-11"),
  end: d("2027-06-13"),
  fulfilment: { type: "delivery", distanceKm: 25 },
};

describe("quote", () => {
  it("returns ordered lines, the total and the applied rules", () => {
    const result = quote(product, delivery, extras, request);
    expect(result).toEqual({
      ok: true,
      quote: {
        lines: [
          {
            kind: "rental_day",
            labelKey: "pricing.line.weekendDay",
            params: { date: "2027-06-11" },
            quantity: 1,
            unitAmount: 15_000,
            total: 15_000,
          },
          {
            kind: "rental_day",
            labelKey: "pricing.line.weekendDay",
            params: { date: "2027-06-12" },
            quantity: 1,
            unitAmount: 15_000,
            total: 15_000,
          },
          {
            kind: "delivery",
            labelKey: "pricing.line.delivery",
            params: { distanceKm: 25 },
            quantity: 1,
            unitAmount: 1_500,
            total: 1_500,
          },
          {
            kind: "extra",
            labelKey: "pricing.line.extra",
            params: { name: "Firewood" },
            quantity: 2,
            unitAmount: 500,
            total: 1_000,
          },
        ],
        total: 32_500,
        appliedRuleIds: ["summer", "km", "wood"],
      },
    });
  });

  it("counts one day for a one-day rental and two across the DST change", () => {
    const rentalDays = (start: string, end: string) => {
      const result = quote(product, delivery, [], { ...request, start: d(start), end: d(end) });
      return result.ok && result.quote.lines.filter((l) => l.kind === "rental_day").map((l) => l.params.date);
    };
    expect(rentalDays("2027-06-12", "2027-06-13")).toEqual(["2027-06-12"]);
    expect(rentalDays("2027-03-27", "2027-03-29")).toEqual(["2027-03-27", "2027-03-28"]);
  });

  it.each([
    ["the same day", "2027-06-12", "2027-06-12"],
    ["an earlier end", "2027-06-12", "2027-06-10"],
    ["an impossible date", "2027-02-30", "2027-03-02"],
  ])("returns INVALID_RANGE for %s", (_, start, end) => {
    const bad = { ...request, start: start as QuoteRequest["start"], end: end as QuoteRequest["end"] };
    expect(quote(product, delivery, extras, bad)).toEqual({ ok: false, error: { code: "INVALID_RANGE" } });
  });

  it("passes on minimum length, delivery and extra errors", () => {
    const strict = { ...product, minLengths: [{ id: "min", days: 3 }] };
    expect(quote(strict, delivery, extras, request)).toEqual({
      ok: false,
      error: { code: "MIN_LENGTH", requiredDays: 3 },
    });
    expect(quote(product, { ...delivery, maxKm: 20 }, extras, request)).toEqual({
      ok: false,
      error: { code: "OUT_OF_AREA", maxKm: 20 },
    });
    expect(quote(product, delivery, extras, { ...request, extras: [{ id: "nope" }] })).toEqual({
      ok: false,
      error: { code: "UNKNOWN_EXTRA", extraId: "nope" },
    });
  });

  it.each([99.5, -100, Number.NaN])("throws on the invalid amount %s in company data", (price) => {
    expect(() => quote({ ...product, prices: { weekday: price, weekend: price } }, delivery, [], {
      ...request,
      start: d("2027-09-06"),
      end: d("2027-09-07"),
    })).toThrow(RangeError);
  });
});

describe("property: total equals the sum of the lines", () => {
  /** Small seeded generator (mulberry32), so a failure can be reproduced. */
  function random(seed: number) {
    let state = seed;
    const next = () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
    const maybe = <T>(value: () => T) => (next() < 0.5 ? value() : undefined);
    return { next, int, maybe };
  }

  it("holds for 2000 random quotes", () => {
    const { next, int, maybe } = random(20270624);
    const money = () => int(0, 30_000);
    let successes = 0;

    for (let i = 0; i < 2000; i++) {
      const start = addDays(d("2027-01-01"), int(0, 1000));
      const length = int(1, 10);
      const rules: DeliveryRule[] = [
        { id: "d", type: "free" },
        { id: "d", type: "fixed", amount: money() },
        { id: "d", type: "per_km", perKm: int(0, 200), freeKm: maybe(() => int(0, 30)), minFee: maybe(money) },
        { id: "d", type: "bands", bands: [{ toKm: 40, fee: money() }, { toKm: 120, fee: money() }] },
      ];
      const result = quote(
        {
          id: "p",
          prices: { weekday: money(), weekend: maybe(money), holiday: maybe(money) },
          extraDay: maybe(money),
          holidayOverridesExtraDay: next() < 0.5,
          seasons: [{ id: "s", range: { from: start, to: addDays(start, int(0, 5)) }, prices: { weekend: maybe(money) } }],
          packages: [{ id: "k", name: "K", startDay: int(0, 6) as Weekday, length: int(1, 4), price: money() }],
        },
        { ...rules[int(0, 3)], roundTrip: next() < 0.5, selfPickup: true },
        [
          { id: "a", name: "A", priceType: "per_booking", price: money(), mandatory: next() < 0.5 },
          { id: "b", name: "B", priceType: "per_day", price: money() },
          { id: "c", name: "C", priceType: "per_unit", price: money() },
        ],
        {
          start,
          end: addDays(start, length),
          fulfilment: next() < 0.2 ? { type: "pickup" } : { type: "delivery", distanceKm: next() * 120 },
          extras: [{ id: "b" }, { id: "c", quantity: int(1, 5) }].filter(() => next() < 0.5),
        },
      );

      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      successes++;
      const { lines, total } = result.quote;
      expect(total).toBe(lines.reduce((sum, l) => sum + l.total, 0));
      expect(Number.isSafeInteger(total)).toBe(true);
      for (const l of lines) expect(l.total).toBe(l.unitAmount * l.quantity);
    }
    expect(successes).toBe(2000);
  });
});
