import { describe, expect, it } from "vitest";
import { addDays, localDate } from "./dates";
import { PRICE_STALE_DAYS, priceDisplay, type DisplayCompany, type PriceStatus } from "./price-display";

const d = localDate;
const now = d("2027-03-01");
const publicPrice = { amount: 8_000, source: "https://example.com/hinnad", checkedAt: d("2027-02-10") };
const pricing: DisplayCompany["pricing"] = {
  product: { id: "tub", prices: { weekday: 9_000 } },
  deliveryRule: { id: "r", type: "free", maxKm: 80 },
  extras: [],
};
const company = (priceStatus: PriceStatus): DisplayCompany => ({ priceStatus, publicPrice, pricing });
const request = {
  start: d("2027-06-07"),
  end: d("2027-06-08"),
  fulfilment: { type: "delivery" as const, distanceKm: 30 },
};

describe("never calculates for unconfirmed companies", () => {
  it("asks for none, even when data exists", () => {
    expect(priceDisplay(company("none"), request, now)).toEqual({ kind: "ask", reason: "NO_PRICE" });
  });

  it("shows only the sourced public price for public_from", () => {
    expect(priceDisplay(company("public_from"), request, now)).toEqual({ kind: "from", ...publicPrice });
  });

  it("asks when the status is unexpected", () => {
    expect(priceDisplay(company("" as PriceStatus), request, now)).toEqual({ kind: "ask", reason: "NO_PRICE" });
  });
});

describe("public_from", () => {
  const shown = (checkedAt: string, today: string) =>
    priceDisplay({ priceStatus: "public_from", publicPrice: { ...publicPrice, checkedAt: d(checkedAt) } }, {}, d(today));

  it("hides a stale price", () => {
    expect(shown("2027-01-01", "2027-07-15")).toEqual({ kind: "ask", reason: "STALE" });
  });

  it(`still shows a price on day ${PRICE_STALE_DAYS}, not the day after`, () => {
    const checked = d("2027-01-01");
    expect(shown(checked, addDays(checked, 180)).kind).toBe("from");
    expect(shown(checked, addDays(checked, 181)).kind).toBe("ask");
  });

  it.each([
    ["no price", undefined],
    ["no source", { ...publicPrice, source: "" }],
    ["a bad date", { ...publicPrice, checkedAt: "10.02.2027" as typeof publicPrice.checkedAt }],
  ])("asks when there is %s", (_, price) => {
    expect(priceDisplay({ priceStatus: "public_from", publicPrice: price }, {}, now)).toEqual({
      kind: "ask",
      reason: "NO_PRICE",
    });
  });
});

describe.each([
  ["confirmed", "estimate"],
  ["bookable", "exact"],
] as const)("%s", (status, kind) => {
  it(`returns an ${kind} quote for a full request`, () => {
    expect(priceDisplay(company(status), request, now)).toMatchObject({ kind, quote: { total: 9_000 } });
  });

  it("quotes self pick-up as a location", () => {
    const pickup = { ...company(status), pricing: { ...pricing, deliveryRule: { id: "r", type: "free" as const, selfPickup: true } } };
    expect(priceDisplay(pickup, { ...request, fulfilment: { type: "pickup" } }, now).kind).toBe(kind);
  });

  it.each([
    ["nothing", {}],
    ["no dates", { fulfilment: request.fulfilment }],
    ["no location", { start: request.start, end: request.end }],
  ])("shows a from price with %s", (_, partial) => {
    expect(priceDisplay(company(status), partial, now)).toEqual({ kind: "from", amount: 9_000 });
  });

  it("reports why a quote isn't possible", () => {
    const far = { ...request, fulfilment: { type: "delivery" as const, distanceKm: 81 } };
    expect(priceDisplay(company(status), far, now)).toEqual({ kind: "unavailable", reason: "OUT_OF_AREA" });
  });

  it("says how many days are needed", () => {
    const strict = { ...pricing, product: { ...pricing.product, minLengths: [{ id: "m", days: 2 }] } };
    expect(priceDisplay({ priceStatus: status, pricing: strict }, request, now)).toEqual({
      kind: "unavailable",
      reason: "MIN_LENGTH",
      requiredDays: 2,
    });
  });

  it("asks when the company has no price data", () => {
    expect(priceDisplay({ priceStatus: status, publicPrice }, request, now)).toEqual({
      kind: "ask",
      reason: "NO_PRICE",
    });
  });
});

describe("deterministic time", () => {
  it("gives the same result for the same inputs", () => {
    expect(priceDisplay(company("confirmed"), request, now)).toEqual(
      priceDisplay(company("confirmed"), request, now),
    );
  });
});
