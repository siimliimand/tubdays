import { describe, expect, it } from "vitest";
import { addDays, localDate, PRICE_STALE_DAYS } from "@/lib/pricing";
import { missingForBooking, type ReadinessFacts } from "./readiness";

const today = localDate("2027-06-01");
const ready: ReadinessFacts = {
  claimed: true,
  allowed: true,
  termsAccepted: true,
  units: [{ id: "u1", productId: "p1", active: true }],
  products: [{ id: "p1", active: true, rateConfirmedAt: today }],
  delivery: { type: "free", selfPickup: false },
  settings: {
    deliveryFrom: "10:00",
    deliveryTo: "12:00",
    pickupBy: "11:00",
    rentalTerms: "Tingimused",
    cancellationPolicy: "Tühistamine",
  },
  feedUnitIds: [],
};
const missing = (facts: Partial<ReadinessFacts> = {}) => missingForBooking({ ...ready, ...facts }, today);

describe("missingForBooking", () => {
  it("has nothing to say about a company that is ready", () => {
    expect(missing()).toEqual([]);
    expect(missing({ feedUnitIds: ["u1", "u1"] })).toEqual([]);
  });

  it.each([
    ["claimed", { claimed: false }],
    ["allowed", { allowed: false }],
    ["terms", { termsAccepted: false }],
    ["unit", { units: [] }],
    ["unit", { units: [{ id: "u1", productId: "p1", active: false }] }],
    ["rate", { products: [{ id: "p1", active: true, rateConfirmedAt: null }] }],
    ["rate", { products: [{ id: "p1", active: false, rateConfirmedAt: today }] }],
    ["fulfilment", { delivery: null }],
    ["fulfilment", { delivery: { type: null, selfPickup: false } }],
    ["times", { settings: { ...ready.settings!, pickupBy: null } }],
    ["texts", { settings: { ...ready.settings!, cancellationPolicy: "" } }],
    ["calendars", { feedUnitIds: ["u1", null] }],
    ["calendars", { feedUnitIds: ["gone"] }],
  ] as const)("lists %s", (part, facts) => {
    expect(missing(facts)).toEqual([part]);
  });

  it("accepts self pick-up without a delivery fee", () => {
    expect(missing({ delivery: { type: null, selfPickup: true } })).toEqual([]);
  });

  it("needs the fresh rate and the unit on the same product", () => {
    const facts = {
      products: [
        { id: "p1", active: true, rateConfirmedAt: null },
        { id: "p2", active: true, rateConfirmedAt: today },
      ],
    };
    expect(missing(facts)).toEqual(["rate"]);
  });

  it("counts a rate for 180 days", () => {
    const rate = (days: number) => ({
      products: [{ id: "p1", active: true, rateConfirmedAt: addDays(today, -days) }],
    });
    expect(missing(rate(PRICE_STALE_DAYS))).toEqual([]);
    expect(missing(rate(PRICE_STALE_DAYS + 1))).toEqual(["rate"]);
  });

  it("lists everything of a company that has set nothing up, in order", () => {
    const nothing = { units: [], products: [], delivery: null, settings: null, allowed: false };
    expect(missing(nothing)).toEqual(["allowed", "unit", "rate", "fulfilment", "times", "texts"]);
  });
});
