import { describe, expect, it } from "vitest";
import { fixtureCompany } from "@/lib/directory/fixtures";
import type { DirectoryCompany, DirectoryRate } from "@/lib/directory/types";
import { EARTH_RADIUS_KM } from "@/lib/geo/distance";
import { localDate as d } from "@/lib/pricing/dates";
import { EMPTY_QUERY } from "@/lib/search/params";
import { cheapest, estimateProducts, isFresh, type EstimateRequest } from "./calculate";
import { estimatesFor } from "./index";

const NOW = d("2027-05-01");
const BASE = { lat: 58.38, lng: 26.72 };
/** Straight north of the base. */
const at = (km: number) => ({ lat: BASE.lat + (km / EARTH_RADIUS_KM) * (180 / Math.PI), lng: BASE.lng });

const rate = (id: string, weekday: number, extra: Partial<DirectoryRate> = {}, minDays?: number): DirectoryRate => ({
  type: "wood_tub",
  name: id,
  confirmedAt: d("2027-04-01"),
  product: { id, prices: { weekday }, extraDay: 5000, minLengths: minDays ? [{ id: "m", days: minDays }] : undefined },
  ...extra,
});

const company = (extra: Partial<DirectoryCompany> = {}, rates = [rate("Tünn", 9000)]) =>
  fixtureCompany("a", {
    base: BASE,
    serviceAreas: [{ type: "radius", radiusKm: 50 }],
    priceStatus: "confirmed",
    pricing: {
      rates,
      extras: [],
      deliveryRule: { id: "d", type: "per_km", perKm: 100, freeKm: 10 },
    },
    ...extra,
  });

/** Monday and Tuesday, delivered 25 km away. */
const REQUEST: EstimateRequest = { from: d("2027-06-07"), to: d("2027-06-08"), mode: "delivery", point: at(25) };

const result = (subject: DirectoryCompany, request: Partial<EstimateRequest> = {}) =>
  cheapest(estimateProducts(subject, { ...REQUEST, ...request }, NOW))?.result;
const total = (...args: Parameters<typeof result>) => {
  const found = result(...args);
  return found?.ok ? found.quote.total : found?.reason;
};

describe("estimate", () => {
  it("adds the days and the delivery", () => {
    expect(total(company())).toBe(15_500);
    expect(result(company())).toMatchObject({ days: 2, distanceKm: expect.closeTo(25) });
  });

  it("adds mandatory extras and chosen ones", () => {
    const subject = company();
    subject.pricing!.extras = [
      { id: "wood", name: "Puud", priceType: "per_day", price: 500, mandatory: true },
      { id: "lamp", name: "Valgus", priceType: "per_booking", price: 1000 },
    ];
    expect(total(subject)).toBe(16_500);
    expect(total(subject, { extras: [{ id: "lamp" }] })).toBe(17_500);
  });

  it("gives no total without a date or a place", () => {
    expect(total(company(), { from: undefined, to: undefined })).toBe("NO_DATE");
    expect(total(company(), { point: undefined })).toBe("NO_PLACE");
  });

  it("gives no total when a fee can't be worked out", () => {
    const unknown = company();
    unknown.pricing!.deliveryRule = null;
    expect(total(unknown)).toBe("UNKNOWN_FEE");
  });

  it("needs the point inside the service area and the fee's limit", () => {
    expect(total(company(), { point: at(51) })).toBe("OUTSIDE_AREA");
    expect(total(company({ serviceAreas: [] }))).toBe("UNKNOWN_AREA");
    const limited = company();
    limited.pricing!.deliveryRule = { id: "d", type: "free", maxKm: 20 };
    expect(total(limited)).toBe("OUTSIDE_AREA");
  });

  it("allows pick-up only where offered, whatever the delivery fee", () => {
    expect(total(company(), { mode: "pickup" })).toBe("NO_PICKUP");
    const subject = company({ selfPickup: true });
    subject.pricing!.deliveryRule = null;
    expect(total(subject, { mode: "pickup", point: undefined })).toBe(14_000);
  });

  it("states the minimum length", () => {
    const subject = company({}, [rate("Tünn", 9000, {}, 2)]);
    expect(result(subject, { to: REQUEST.from })).toEqual({ ok: false, reason: "MIN_LENGTH", requiredDays: 2 });
    expect(total(subject)).toBe(15_500);
  });

  it("counts the last day, also across the end of summer time", () => {
    for (const [from, to] of [["2027-10-30", "2027-10-31"], ["2027-03-27", "2027-03-28"]]) {
      expect(result(company(), { from: d(from), to: d(to) })).toMatchObject({ ok: true, days: 2 });
    }
  });

  it("stops at 14 days", () => {
    expect(result(company(), { to: d("2027-06-20") })).toMatchObject({ ok: true, days: 14 });
    expect(total(company(), { to: d("2027-06-21") })).toBe("TOO_LONG");
  });

  it("takes the cheapest product that can be rented, of the asked type", () => {
    const rates = [rate("Kallis", 12_000), rate("Odav", 5000, {}, 3), rate("Keskmine", 9000), rate("Saun", 1000, { type: "sauna" })];
    const pick = (type: "wood_tub" | undefined) => cheapest(estimateProducts(company({}, rates), REQUEST, NOW, type))?.name;
    expect(pick("wood_tub")).toBe("Keskmine");
    expect(pick(undefined)).toBe("Saun");
  });

  it("uses a rate for 180 days", () => {
    expect(isFresh(d("2027-01-01"), d("2027-06-30"))).toBe(true);
    expect(isFresh(d("2027-01-01"), d("2027-07-01"))).toBe(false);
    const old = company({}, [rate("Tünn", 9000, { confirmedAt: d("2026-11-01") })]);
    expect(estimateProducts(old, REQUEST, NOW)).toEqual([]);
  });
});

describe("estimatesFor", () => {
  const query = { ...EMPTY_QUERY, date: d("2027-06-07"), until: d("2027-06-08"), point: at(25), label: "Tartu" };

  it("has an entry only for companies with fresh rates", () => {
    const found = estimatesFor([company(), fixtureCompany("b")], query, NOW);
    expect([...found.keys()]).toEqual(["a"]);
    expect(found.get("a")).toMatchObject({ mode: "delivery", result: { ok: true } });
  });

  it("links to the company page with the dates and the rounded point", () => {
    const href = estimatesFor([company()], query, NOW).get("a")!.href;
    expect(href).toBe("/rendifirma/a?asukoht=Tartu&lat=58.605&lng=26.72&kuupaev=2027-06-07&kuni=2027-06-08");
  });

  it("estimates pick-up when asked for or when no place is known", () => {
    const subject = company({ selfPickup: true });
    const mode = (extra: Partial<typeof query>) => estimatesFor([subject], { ...query, ...extra }, NOW).get("a")!.mode;
    expect(mode({})).toBe("delivery");
    expect(mode({ selfPickup: true })).toBe("pickup");
    expect(mode({ point: undefined })).toBe("pickup");
  });
});
