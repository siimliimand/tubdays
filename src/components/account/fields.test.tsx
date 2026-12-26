/** The dashboard's fields and parsers must agree: an untouched form saves what is stored. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PAGE_PARTS } from "@/lib/account/completeness";
import { parseCompanyContacts, parseCompanyOffer } from "@/lib/account/forms";
import type { CompanyDetail } from "@/lib/admin/queries";
import { localDate } from "@/lib/pricing";
import { ContactFields, OfferFields } from "./fields";
import { Completeness, StatsTable } from "./overview";

const today = localDate("2027-03-01");
const source = "https://tubdays.com/rendifirma/test";

function submit(fields: React.ReactNode): FormData {
  const form = document.createElement("form");
  form.innerHTML = renderToStaticMarkup(fields);
  return new FormData(form);
}

const company = {
  id: "a",
  name: "Test Tünnirent",
  type: "OU",
  status: "claimed",
  lat: 58.378,
  lng: 26.729,
  description: "Kaks\nrida",
  website: "https://example.com",
  email: "info@example.com",
  phone: "+372 5000 0001",
  facebook: null,
  instagram: null,
} as CompanyDetail["company"];

const price = { companyId: "a", sourceUrl: source, checkedAt: "2027-01-15", note: null };

const detail = {
  company,
  products: [
    { id: "p1", companyId: "a", type: "wood_tub", name: "Tünn", capacityPersons: 6, active: true },
    { id: "p2", companyId: "a", type: "sauna", name: "Saun", capacityPersons: null, active: false },
  ],
  prices: [
    { id: "x", productId: "p1", amount: 8950, ...price },
    { id: "y", productId: null, amount: 8000, ...price },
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
  outreach: null,
} as unknown as CompanyDetail;

describe("an untouched form", () => {
  it("keeps the contacts", () => {
    const parsed = parseCompanyContacts(submit(<ContactFields company={company} />), company, today);
    expect(parsed).toEqual({
      ok: true,
      value: {
        description: "Kaks\nrida",
        website: "https://example.com",
        email: "info@example.com",
        phone: "+372 5000 0001",
        facebook: null,
        instagram: null,
      },
    });
  });

  it("keeps products, prices with their dates, areas and delivery", () => {
    const parsed = parseCompanyOffer(submit(<OfferFields detail={detail} />), today, source, detail.prices);
    const kept = { sourceUrl: source, checkedAt: "2027-01-15", note: null };
    expect(parsed).toEqual({
      ok: true,
      value: {
        products: [
          { id: "p1", type: "wood_tub", name: "Tünn", capacityPersons: 6, active: true, price: { amount: 8950, ...kept } },
          { id: "p2", type: "sauna", name: "Saun", capacityPersons: null, active: false, price: null },
        ],
        price: { amount: 8000, ...kept },
        areas: [
          { type: "radius", radiusKm: 40.5 },
          { type: "county", countyCodes: ["EE-64", "EE-79"] },
        ],
        delivery: detail.delivery && {
          type: "per_km",
          params: { perKm: 80, freeKm: 10, minFee: 1500, roundTrip: true },
          maxKm: 100,
          selfPickup: true,
        },
      },
    });
  });
});

it("asks for no source or date of a price", () => {
  const names = [...submit(<OfferFields detail={detail} />).keys()];
  expect(names.filter((name) => /\.(source|checked|note)$/.test(name))).toEqual([]);
});

it("offers no status or location field", () => {
  const names = [...submit(<ContactFields company={company} />).keys()];
  expect(names.sort()).toEqual(["description", "email", "facebook", "instagram", "phone", "website"]);
});

it("says what is missing", () => {
  const some = renderToStaticMarkup(<Completeness missing={["price", "area"]} />);
  expect(some).toContain("7 / 9 osa täidetud");
  expect(some).toContain("kehtiv hind, teeninduspiirkond");
  const none = renderToStaticMarkup(<Completeness missing={[]} />);
  expect(none).toContain(`${PAGE_PARTS.length} / ${PAGE_PARTS.length}`);
  expect(none).not.toContain("Puudu:");
});

it("shows each count, zeros included", () => {
  const html = renderToStaticMarkup(<StatsTable stats={[{ type: "view", counts: [0, 3, 12] }]} />);
  expect(html).toContain("Lehe vaatamised");
  expect(html).toContain("<td>0</td><td>3</td><td>12</td>");
});
