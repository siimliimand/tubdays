import { describe, expect, it } from "vitest";
import { fixtureCompany } from "../directory/fixtures";
import { localDate as d } from "../pricing/dates";
import { bookingPrice, type PriceSelection } from "./price";

const TODAY = d("2027-05-01");

const company = fixtureCompany("a", {
  selfPickup: true,
  priceStatus: "none",
  pricing: {
    rates: [
      {
        type: "wood_tub",
        name: "Tünn",
        confirmedAt: d("2027-04-01"),
        product: { id: "p1", prices: { weekday: 9000 }, extraDay: 5000 },
      },
    ],
    extras: [{ id: "wood", name: "Puud", priceType: "per_day", price: 500, mandatory: true }],
    deliveryRule: null,
  },
});

const selection: PriceSelection = {
  productId: "p1",
  startDate: "2027-06-07",
  endDate: "2027-06-09",
  fulfilment: "pickup",
  extras: [],
};

const price = (over: Partial<PriceSelection> = {}) => bookingPrice(company, { ...selection, ...over }, TODAY);

describe("bookingPrice", () => {
  it("is exact for the two days before the end date", () => {
    expect(price()).toMatchObject({ ok: true, quote: { total: 9000 + 5000 + 1000 } });
  });

  it("says why there is none", () => {
    expect(price({ endDate: "2027-06-07" })).toEqual({ ok: false, reason: "INVALID_RANGE" });
    expect(price({ endDate: "2027-07-07" })).toEqual({ ok: false, reason: "TOO_LONG" });
    expect(price({ productId: "other" })).toEqual({ ok: false, reason: "NO_RATE" });
    expect(price({ fulfilment: "delivery" })).toMatchObject({ ok: false, reason: "NO_PLACE" });
    expect(price({ extras: [{ id: "nope" }] })).toMatchObject({ ok: false, reason: "UNKNOWN_EXTRA" });
  });
});
