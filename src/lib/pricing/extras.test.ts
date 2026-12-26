import { describe, expect, it } from "vitest";
import { extrasPrice } from "./extras";
import type { Extra } from "./types";

const extras: Extra[] = [
  { id: "wood", name: "Firewood", priceType: "per_day", price: 500, mandatory: true },
  { id: "lights", name: "LED lights", priceType: "per_booking", price: 1_000 },
  { id: "towel", name: "Towel", priceType: "per_unit", price: 300 },
];

function totals(...args: Parameters<typeof extrasPrice>) {
  const result = extrasPrice(...args);
  return result.ok ? result.lines.map((l) => [l.params.name, l.quantity, l.total]) : result.error;
}

describe("extrasPrice", () => {
  it("always includes mandatory extras, per day", () => {
    expect(totals(extras, [], 2)).toEqual([["Firewood", 2, 1_000]]);
  });

  it("adds selected extras in the company's order", () => {
    expect(totals(extras, [{ id: "towel", quantity: 4 }, { id: "lights" }], 3)).toEqual([
      ["Firewood", 3, 1_500],
      ["LED lights", 1, 1_000],
      ["Towel", 4, 1_200],
    ]);
  });

  it("uses quantity only for per-unit extras, defaulting to 1", () => {
    expect(totals(extras, [{ id: "lights", quantity: 5 }, { id: "towel" }], 1)).toEqual([
      ["Firewood", 1, 500],
      ["LED lights", 1, 1_000],
      ["Towel", 1, 300],
    ]);
  });

  it("does not list a selected mandatory extra twice", () => {
    expect(totals(extras, [{ id: "wood" }, { id: "wood" }], 1)).toEqual([["Firewood", 1, 500]]);
  });

  it("rejects unknown extras", () => {
    expect(totals(extras, [{ id: "sauna" }], 1)).toEqual({ code: "UNKNOWN_EXTRA", extraId: "sauna" });
  });

  it.each([0, -2, 1.5, Number.NaN, 1001, Number.MAX_SAFE_INTEGER])("rejects the quantity %s", (quantity) => {
    expect(totals(extras, [{ id: "towel", quantity }], 1)).toEqual({ code: "INVALID_QUANTITY", extraId: "towel" });
  });
});
