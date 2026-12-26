import { describe, expect, it } from "vitest";
import { deliveryPrice } from "../pricing/delivery";
import { deliveryRuleSchema, serviceAreaSchema, toDeliveryRule } from "./validation";

const row = { id: "r1", maxKm: null, selfPickup: false };

describe("delivery rules", () => {
  it("rejects per_km without a rate", () => {
    expect(deliveryRuleSchema.safeParse({ ...row, type: "per_km", params: {} }).success).toBe(false);
  });

  it("maps a stored row to the pricing engine's rule", () => {
    const rule = toDeliveryRule({ ...row, type: "per_km", params: { perKm: 100, freeKm: 10 }, maxKm: 60 });
    expect(rule).toEqual({ id: "r1", type: "per_km", perKm: 100, freeKm: 10, maxKm: 60, selfPickup: false });
    expect(deliveryPrice(rule!, { type: "delivery", distanceKm: 25 })).toMatchObject({ line: { total: 1500 } });
  });

  it("returns null when the fee isn't known", () => {
    expect(toDeliveryRule({ ...row, type: null, params: null, selfPickup: true })).toBeNull();
  });
});

it("checks service area values", () => {
  expect(serviceAreaSchema.safeParse({ type: "county", countyCodes: ["EE-79"] }).success).toBe(true);
  expect(serviceAreaSchema.safeParse({ type: "county", countyCodes: ["EE-78"] }).success).toBe(false);
  expect(serviceAreaSchema.safeParse({ type: "polygon", polygon: "not json" }).success).toBe(false);
});
