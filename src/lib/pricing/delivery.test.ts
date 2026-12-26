import { describe, expect, it } from "vitest";
import { deliveryPrice } from "./delivery";
import type { DeliveryRule } from "./types";

function fee(rule: DeliveryRule, distanceKm: number) {
  const result = deliveryPrice(rule, { type: "delivery", distanceKm });
  return result.ok ? result.line.total : result.error.code;
}

describe("free and fixed", () => {
  it("charges nothing or the fixed amount", () => {
    expect(fee({ id: "r", type: "free" }, 200)).toBe(0);
    expect(fee({ id: "r", type: "fixed", amount: 2_500 }, 3)).toBe(2_500);
  });
});

describe("per km", () => {
  it("rounds up to whole kilometres", () => {
    expect(fee({ id: "r", type: "per_km", perKm: 85 }, 12.4)).toBe(1_105);
  });

  it("subtracts the free kilometres", () => {
    const rule: DeliveryRule = { id: "r", type: "per_km", perKm: 100, freeKm: 10 };
    expect(fee(rule, 25)).toBe(1_500);
    expect(fee(rule, 10)).toBe(0);
    expect(fee(rule, 4)).toBe(0);
    expect(fee(rule, 10.1)).toBe(100);
  });

  it("is not pushed up a kilometre by floating point noise", () => {
    expect(fee({ id: "r", type: "per_km", perKm: 100, freeKm: 10.3 }, 25.3)).toBe(1_500);
  });

  it("applies the minimum fee to every delivery", () => {
    const rule: DeliveryRule = { id: "r", type: "per_km", perKm: 100, freeKm: 5, minFee: 2_000 };
    expect(fee(rule, 3)).toBe(2_000);
    expect(fee(rule, 15)).toBe(2_000);
    expect(fee(rule, 40)).toBe(3_500);
  });
});

describe("bands", () => {
  const rule: DeliveryRule = {
    id: "r",
    type: "bands",
    bands: [
      { toKm: 80, fee: 4_000 },
      { toKm: 20, fee: 0 },
      { toKm: 50, fee: 2_000 },
    ],
  };

  it.each([
    [0, 0],
    [20, 0],
    [20.1, 2_000],
    [50, 2_000],
    [50.1, 4_000],
    [80, 4_000],
    [80.1, "OUT_OF_AREA"],
  ])("charges %s km as %s", (km, expected) => {
    expect(fee(rule, km)).toBe(expected);
  });

  it("serves no distance when there are no bands", () => {
    expect(fee({ id: "r", type: "bands", bands: [] }, 1)).toBe("OUT_OF_AREA");
  });
});

describe("limits and round trip", () => {
  it("includes the maximum distance and rejects beyond it", () => {
    const rule: DeliveryRule = { id: "r", type: "free", maxKm: 80 };
    expect(fee(rule, 80)).toBe(0);
    expect(deliveryPrice(rule, { type: "delivery", distanceKm: 81 })).toEqual({
      ok: false,
      error: { code: "OUT_OF_AREA", maxKm: 80 },
    });
  });

  it("charges twice for a round trip", () => {
    const rule: DeliveryRule = { id: "r", type: "fixed", amount: 2_000, roundTrip: true };
    const result = deliveryPrice(rule, { type: "delivery", distanceKm: 5 });
    expect(result).toMatchObject({
      ok: true,
      line: { labelKey: "pricing.line.deliveryRoundTrip", quantity: 2, unitAmount: 2_000, total: 4_000 },
    });
  });

  it.each([-1, Number.NaN, Infinity])("rejects the distance %s", (km) => {
    expect(fee({ id: "r", type: "free" }, km)).toBe("INVALID_DISTANCE");
  });
});

describe("self pick-up", () => {
  it("is free when allowed, whatever the delivery fee", () => {
    const result = deliveryPrice({ id: "r", type: "fixed", amount: 2_000, selfPickup: true }, { type: "pickup" });
    expect(result).toMatchObject({ ok: true, line: { labelKey: "pricing.line.pickup", total: 0 } });
  });

  it("is rejected when not allowed", () => {
    expect(deliveryPrice({ id: "r", type: "free" }, { type: "pickup" })).toEqual({
      ok: false,
      error: { code: "PICKUP_NOT_AVAILABLE" },
    });
  });
});
