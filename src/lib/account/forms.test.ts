import { describe, expect, it } from "vitest";
import type { CompanyDetail } from "@/lib/admin/queries";
import { localDate } from "@/lib/pricing";
import { missingParts, oldestPriceAge, PAGE_PARTS } from "./completeness";
import { parseCompanyContacts, parseCompanyOffer } from "./forms";
import { companySource, isCompanySupplied } from "./source";

const today = localDate("2027-04-10");
const source = companySource("acme");

const company = {
  id: "c",
  slug: "acme",
  name: "Acme",
  type: "OU",
  status: "claimed",
  lat: 58.4,
  lng: 26.7,
  description: null,
  website: null,
  email: null,
  phone: null,
} as CompanyDetail["company"];

const stored = (productId: string | null, amount: number, checkedAt: string, sourceUrl = source) => ({
  id: `price-${productId}`,
  companyId: "c",
  productId,
  amount,
  sourceUrl,
  checkedAt,
  note: null,
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

function value<T>(parsed: { ok: true; value: T } | { ok: false; errors: object }): T {
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  return parsed.value;
}

describe("contacts", () => {
  it("returns only the fields a company may set", () => {
    const parsed = parseCompanyContacts(
      form({ description: "Tünnid", email: "uus@acme.example", status: "hidden", slug: "x", lat: "1", name: "Muu" }),
      company,
      today,
    );
    expect(value(parsed)).toEqual({
      description: "Tünnid",
      website: null,
      email: "uus@acme.example",
      phone: null,
      facebook: null,
      instagram: null,
    });
  });

  it("refuses what the admin form refuses", () => {
    const parsed = parseCompanyContacts(
      form({ email: "pole", website: "javascript:alert(1)", phone: "helista" }),
      company,
      today,
    );
    expect(parsed.ok ? [] : Object.keys(parsed.errors).sort()).toEqual(["email", "phone", "website"]);
  });
});

describe("prices", () => {
  const product = { "product.0.id": "p1", "product.0.type": "wood_tub", "product.0.name": "Tünn", "product.0.active": "on" };

  it("are sourced to the company's page and dated today, whatever the request says", () => {
    const offer = value(
      parseCompanyOffer(
        form({
          products: "1",
          ...product,
          "product.0.price": "80",
          "product.0.source": "https://other.example",
          "product.0.checked": "2020-01-01",
          "product.0.note": "x",
          "company.price": "90",
        }),
        today,
        source,
        [],
      ),
    );
    const supplied = { sourceUrl: source, checkedAt: "2027-04-10", note: null };
    expect(offer.products[0].price).toEqual({ amount: 8000, ...supplied });
    expect(offer.price).toEqual({ amount: 9000, ...supplied });
  });

  it("keep their date when a company-supplied amount is unchanged", () => {
    const submitted = form({ products: "1", ...product, "product.0.price": "80", "company.price": "95" });
    const offer = value(
      parseCompanyOffer(submitted, today, source, [stored("p1", 8000, "2027-01-05"), stored(null, 9000, "2027-01-05")]),
    );
    expect(offer.products[0].price?.checkedAt).toBe("2027-01-05");
    expect(offer.price?.checkedAt).toBe("2027-04-10");
  });

  it("become company-supplied when saved over a publicly collected one", () => {
    const offer = value(
      parseCompanyOffer(form({ products: "0", "company.price": "90" }), today, source, [
        stored(null, 9000, "2027-01-05", "https://acme.example/hinnad"),
      ]),
    );
    expect(offer.price).toMatchObject({ sourceUrl: source, checkedAt: "2027-04-10" });
  });

  it("know a company's own page from any other source", () => {
    expect(isCompanySupplied(source)).toBe(true);
    expect(isCompanySupplied("https://tubdays.com.example/rendifirma/acme")).toBe(false);
    expect(isCompanySupplied("https://acme.example/hinnad")).toBe(false);
  });
});

describe("completeness", () => {
  // The type calls `delivery` and `outreach` rows, but a company may have neither.
  const empty = { company, products: [], prices: [], areas: [], delivery: null, outreach: null } as unknown as CompanyDetail;

  it("lists everything on an empty page", () => {
    expect(missingParts(empty, today, false)).toEqual([...PAGE_PARTS]);
    expect(oldestPriceAge(empty, today)).toBeNull();
  });

  it("counts a price for 180 days and not after", () => {
    const priced = (checkedAt: string) => ({ ...empty, prices: [stored(null, 8000, checkedAt)] });
    expect(missingParts(priced("2026-10-12"), today, false)).not.toContain("price");
    expect(oldestPriceAge(priced("2026-10-12"), today)).toBe(180);
    expect(missingParts(priced("2026-10-11"), today, false)).toContain("price");
  });

  it("ignores the price of a withdrawn product", () => {
    const withdrawn = {
      ...empty,
      products: [{ id: "p1", active: false } as CompanyDetail["products"][number]],
      prices: [stored("p1", 8000, "2027-04-01")],
    };
    expect(missingParts(withdrawn, today, false)).toEqual(expect.arrayContaining(["products", "price"]));
    expect(oldestPriceAge(withdrawn, today)).toBeNull();
  });
});
