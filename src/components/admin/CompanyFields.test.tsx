/** The forms and their parsers must agree on field names: an untouched form saves what is stored. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseDetails, parseOffer, parseOutreach } from "@/lib/admin/forms";
import type { CompanyDetail } from "@/lib/admin/queries";
import { localDate } from "@/lib/pricing";
import { DetailsFields, OfferFields, OutreachFields } from "./CompanyFields";

const today = localDate("2027-03-01");

function submit(fields: React.ReactNode): FormData {
  const form = document.createElement("form");
  form.innerHTML = renderToStaticMarkup(fields);
  return new FormData(form);
}

const stored = {
  name: "Test Tünnirent",
  legalName: "Test OÜ",
  registryCode: "12345678",
  type: "OU" as const,
  description: "Kaks\nrida",
  website: "https://example.com",
  email: "info@example.com",
  phone: "+372 5000 0001",
  facebook: null,
  instagram: null,
  address: "Tartu",
  lat: 58.378,
  lng: 26.729,
  status: "claimed" as const,
  lastCheckedAt: "2027-02-01",
};

const price = { sourceUrl: "https://example.com/hinnad", checkedAt: "2027-01-15", note: "E–N" };

const detail = {
  company: { ...stored, id: "a", website: stored.website },
  products: [
    { id: "p1", companyId: "a", type: "wood_tub", name: "Tünn", capacityPersons: 6, active: true },
    { id: "p2", companyId: "a", type: "sauna", name: "Saun", capacityPersons: null, active: false },
  ],
  prices: [
    { id: "x", companyId: "a", productId: "p1", amount: 8950, ...price },
    { id: "y", companyId: "a", productId: null, amount: 8000, ...price, note: null },
  ],
  areas: [
    { id: "r", companyId: "a", type: "radius", radiusKm: 40.5, countyCodes: null, polygon: null },
    { id: "c", companyId: "a", type: "county", radiusKm: null, countyCodes: ["EE-64", "EE-79"], polygon: null },
  ],
  delivery: {
    id: "d",
    companyId: "a",
    type: "per_km",
    params: { perKm: 80, freeKm: 10, minFee: 1500, roundTrip: true },
    maxKm: 100,
    selfPickup: true,
  },
  outreach: {
    companyId: "a",
    status: "emailed",
    lastContactAt: "2027-02-20",
    channel: "e-kiri",
    notes: "a\nb",
    doNotContact: true,
  },
} as unknown as CompanyDetail;

describe("an untouched form", () => {
  it("keeps the details", () => {
    expect(parseDetails(submit(<DetailsFields company={detail.company} />), today)).toEqual({
      ok: true,
      value: { ...stored, previousStatus: "claimed" },
    });
  });

  it("keeps the offer", () => {
    expect(parseOffer(submit(<OfferFields detail={detail} today={today} />), today)).toEqual({
      ok: true,
      value: {
        products: [
          {
            id: "p1",
            type: "wood_tub",
            name: "Tünn",
            capacityPersons: 6,
            active: true,
            price: { amount: 8950, ...price },
          },
          { id: "p2", type: "sauna", name: "Saun", capacityPersons: null, active: false, price: null },
        ],
        price: { amount: 8000, ...price, note: null },
        areas: [
          { type: "radius", radiusKm: 40.5 },
          { type: "county", countyCodes: ["EE-64", "EE-79"] },
        ],
        delivery: { type: "per_km", params: detail.delivery!.params, maxKm: 100, selfPickup: true },
      },
    });
  });

  it("keeps band prices", () => {
    const bands = { bands: [{ toKm: 20, fee: 1550 }, { toKm: 50, fee: 3500 }] };
    const banded = { ...detail, delivery: { ...detail.delivery!, type: "bands" as const, params: bands } };
    expect(parseOffer(submit(<OfferFields detail={banded} today={today} />), today)).toMatchObject({
      ok: true,
      value: { delivery: { type: "bands", params: bands } },
    });
  });

  it("keeps outreach", () => {
    const { companyId, ...values } = detail.outreach!;
    expect(companyId).toBe("a");
    expect(parseOutreach(submit(<OutreachFields outreach={detail.outreach} />), today)).toEqual({
      ok: true,
      value: values,
    });
  });
});
