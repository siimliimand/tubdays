import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { saveDetails, saveOffer, saveOutreach, withdrawCompany } from "@/lib/admin/companies";
import { parseDetails, parseOffer, parseOutreach, type Parsed } from "@/lib/admin/forms";
import { getCompanyDetail, listCompanies } from "@/lib/admin/queries";
import { d1Runner } from "@/lib/admin/runner";
import { runImport } from "@/lib/db/import/run";
import { csv } from "@/lib/db/import/test-csv";
import { nextToContact, publicCompanies } from "@/lib/db/queries";
import { company, outreach, product, publicPrice, serviceArea } from "@/lib/db/schema";
import { localDate } from "@/lib/pricing";
import { env } from "cloudflare:workers";
import { db, details, form, migrate, reset, row } from "./admin-helpers";

beforeAll(migrate);
beforeEach(async () => {
  await reset();
});

const today = localDate("2027-03-01");
const runner = d1Runner(env.DB);

function value<T>(parsed: Parsed<T>): T {
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  return parsed.value;
}
const errorFields = (parsed: Parsed<unknown>) => (parsed.ok ? [] : Object.keys(parsed.errors).sort());

const imported = {
  name: "Test Tünnirent",
  phone: "+372 5000 0001",
  website: "https://example.com",
  products: "wood_tub:6",
  service_radius_km: "40",
  price_wood_tub: "89",
  price_source_url: "https://example.com/hinnad",
};

async function importOne() {
  await runImport(csv(imported), runner);
  const [found] = await db.select().from(company);
  return (await getCompanyDetail(db, found.id))!;
}

const offer = (extra: Record<string, string | string[]> = {}) => form({ products: "1", ...extra });
const newProduct = {
  "product.0.type": "sauna",
  "product.0.name": "Saun",
  "product.0.active": "on",
  "product.0.price": "120",
  "product.0.source": "example.com/saun",
  "product.0.checked": "2027-02-01",
};

describe("list and detail", () => {
  beforeEach(async () => {
    await db
      .insert(company)
      .values([
        row("a", { name: "Õnne Tünnid" }),
        row("b", { name: "Saunarent", status: "hidden" }),
        row("c", { name: "Tünnirent", status: "removed" }),
      ]);
    await db.insert(outreach).values({ companyId: "b", status: "emailed" });
  });

  const slugs = async (filter?: Parameters<typeof listCompanies>[1]) =>
    (await listCompanies(db, filter)).map((c) => c.id).sort();

  it("lists every company with its statuses", async () => {
    expect(await slugs()).toEqual(["a", "b", "c"]);
    expect((await listCompanies(db)).find((c) => c.id === "a")?.outreachStatus).toBe("not_contacted");
  });

  it("searches by name in any case, Estonian letters included", async () => {
    expect(await slugs({ search: "õnne" })).toEqual(["a"]);
    expect(await slugs({ search: " TÜNNIRENT " })).toEqual(["c"]);
    expect(await slugs({ search: "tünn" })).toEqual(["a", "c"]);
  });

  it("filters by either status", async () => {
    expect(await slugs({ status: "hidden" })).toEqual(["b"]);
    expect(await slugs({ outreach: "emailed" })).toEqual(["b"]);
    expect(await slugs({ outreach: "not_contacted" })).toEqual(["a", "c"]);
    expect(await slugs({ outreach: "not_contacted", status: "removed" })).toEqual(["c"]);
  });

  it("returns a company with its facts, or null", async () => {
    expect(await getCompanyDetail(db, "a")).toMatchObject({ company: { slug: "a" }, products: [], delivery: null });
    expect(await getCompanyDetail(db, "missing")).toBeNull();
  });
});

describe("details", () => {
  it("marks every invalid field", () => {
    const parsed = parseDetails(
      details({ name: " ", lat: "60.2", lng: "x", registryCode: "12", email: "a", website: "nope", status: "gone" }),
      today,
    );
    expect(errorFields(parsed)).toEqual(["email", "lat", "lng", "name", "registryCode", "status", "website"]);
    expect(errorFields(parseDetails(details({ lastCheckedAt: "2027-03-02" }), today))).toEqual(["lastCheckedAt"]);
  });

  it("accepts the web addresses the import accepts, and no other schemes", () => {
    const website = (url: string) => parseDetails(details({ website: url }), today);
    expect(value(website("http://tünni_rent.ee/a")).website).toBe("http://tünni_rent.ee/a");
    expect(errorFields(website("javascript:alert(1)"))).toEqual(["website"]);
  });

  it("saves the fields and keeps the slug", async () => {
    await db.insert(company).values(row("a"));
    const input = value(parseDetails(details({ website: "example.com", description: "a\r\nb" }), today));
    expect(await saveDetails(db, "a", input, new Date("2027-03-01T10:00:00Z"))).toEqual({ ok: true });

    const [saved] = await db.select().from(company);
    expect(saved).toMatchObject({
      slug: "a",
      name: "Test Tünnirent",
      lat: 58.378,
      website: "https://example.com",
      description: "a\nb",
      email: null,
      dataSource: "public",
      updatedAt: "2027-03-01T10:00:00.000Z",
    });
  });

  it("makes a claimed company's data its own, so an import leaves it alone", async () => {
    const { company: before } = await importOne();
    const input = value(parseDetails(details({ status: "claimed", phone: "+372 5111 1111" }), today));
    await saveDetails(db, before.id, input);

    const report = await runImport(csv({ ...imported, slug: before.slug }), runner);
    expect(report.statementCount).toBe(0);
    expect((await db.select().from(company))[0]).toMatchObject({
      status: "claimed",
      dataSource: "company",
      phone: "+372 5111 1111",
    });
  });

  it("hands the data back to the import when the claim is taken back", async () => {
    await db.insert(company).values(row("a", { status: "claimed", dataSource: "company" }));
    await saveDetails(db, "a", value(parseDetails(details({ previousStatus: "claimed" }), today)));
    expect((await db.select().from(company))[0].dataSource).toBe("public");
  });

  it("does not hide or remove without the confirmation form", async () => {
    await db.insert(company).values(row("a"));
    const result = await saveDetails(db, "a", value(parseDetails(details({ status: "removed" }), today)));
    expect(result).toMatchObject({ ok: false, errors: { status: expect.any(String) } });
    expect((await db.select().from(company))[0].status).toBe("unclaimed");
  });

  it("does not let an outdated form undo a removal", async () => {
    await db.insert(company).values(row("a", { status: "removed" }));
    const result = await saveDetails(db, "a", value(parseDetails(details(), today)));
    expect(result.ok).toBe(false);
    expect((await db.select().from(company))[0].status).toBe("removed");
  });
});

describe("offer", () => {
  it("marks invalid fields", () => {
    const parsed = parseOffer(
      offer({
        ...newProduct,
        "product.0.price": "0",
        "company.price": "-5",
        "company.source": "",
        "company.checked": "",
        radiusKm: "-1",
        "delivery.type": "per_km",
        "delivery.amount": "5",
      }),
      today,
    );
    expect(errorFields(parsed)).toEqual([
      "company.checked",
      "company.price",
      "company.source",
      "delivery.amount",
      "delivery.perKm",
      "product.0.price",
      "radiusKm",
    ]);
  });

  it("skips untouched blank rows", () => {
    const parsed = value(parseOffer(offer({ "product.0.active": "on", "product.0.source": "example.com" }), today));
    expect(parsed).toEqual({ products: [], price: null, areas: [], delivery: null });
  });

  it("saves products, prices, areas and delivery, and replaces them", async () => {
    await db.insert(company).values(row("a"));
    const first = value(
      parseOffer(
        offer({
          ...newProduct,
          "company.price": "99,50",
          "company.source": "https://example.com",
          "company.checked": "2027-02-01",
          radiusKm: "50",
          county: ["EE-79", "EE-64"],
          "delivery.type": "bands",
          "delivery.bands": "20:15; 50:35",
          "delivery.roundTrip": "on",
        }),
        today,
      ),
    );
    expect(await saveOffer(db, "a", first)).toEqual({ ok: true });

    let detail = (await getCompanyDetail(db, "a"))!;
    const [sauna] = detail.products;
    expect(sauna).toMatchObject({ type: "sauna", name: "Saun", active: true });
    expect(detail.prices.map((p) => [p.productId, p.amount]).sort()).toEqual(
      [[sauna.id, 12000], [null, 9950]].sort(),
    );
    expect(detail.areas.map((a) => a.type).sort()).toEqual(["county", "radius"]);
    expect(detail.delivery).toMatchObject({
      type: "bands",
      params: { bands: [{ toKm: 20, fee: 1500 }, { toKm: 50, fee: 3500 }], roundTrip: true },
    });
    expect(detail.company.priceStatus).toBe("public_from");

    // The product is switched off and everything else cleared.
    const second = value(
      parseOffer(offer({ "product.0.id": sauna.id, "product.0.type": "sauna", "product.0.name": "Saun" }), today),
    );
    await saveOffer(db, "a", second);
    detail = (await getCompanyDetail(db, "a"))!;
    expect(detail.products).toMatchObject([{ id: sauna.id, active: false }]);
    expect(detail).toMatchObject({ prices: [], areas: [], delivery: null, company: { priceStatus: "none" } });
  });

  it("keeps a polygon area", async () => {
    await db.insert(company).values(row("a"));
    await db.insert(serviceArea).values({ companyId: "a", type: "polygon", polygon: "{}" });
    await saveOffer(db, "a", value(parseOffer(offer(), today)));
    expect(await db.select().from(serviceArea)).toHaveLength(1);
  });

  it("refuses another company's product and writes nothing", async () => {
    await db.insert(company).values([row("a"), row("b")]);
    await db.insert(product).values({ id: "p", companyId: "b", type: "sauna", name: "Saun" });
    const input = value(parseOffer(offer({ ...newProduct, "product.0.id": "p" }), today));
    expect((await saveOffer(db, "a", input)).ok).toBe(false);
    expect(await db.select().from(publicPrice)).toEqual([]);
  });

  it("stops an import overwriting a claimed company's offer", async () => {
    const { company: found } = await importOne();
    await db.update(company).set({ status: "claimed" });
    await saveOffer(db, found.id, value(parseOffer(offer(newProduct), today)));

    expect((await runImport(csv({ ...imported, slug: found.slug }), runner)).statementCount).toBe(0);
    expect((await db.select().from(company))[0].dataSource).toBe("company");
  });
});

describe("removal", () => {
  it("keeps a removed company, and an import keeps it removed", async () => {
    const { company: found } = await importOne();
    expect(await withdrawCompany(db, found.id, "removed")).toEqual({ ok: true });

    const report = await runImport(csv({ ...imported, phone: "+372 5999 9999" }), runner);
    expect(report).toMatchObject({ statementCount: 0, created: [] });
    expect(report.removed).toHaveLength(1);
    expect((await db.select().from(company))[0]).toMatchObject({ status: "removed", phone: imported.phone });
    expect(await db.select().from(product)).toHaveLength(1);
    expect(await publicCompanies(db)).toEqual([]);
  });

  it("hides, but does not turn a removed company into a hidden one", async () => {
    await db.insert(company).values([row("a"), row("b", { status: "removed" })]);
    expect((await withdrawCompany(db, "a", "hidden")).ok).toBe(true);
    expect((await withdrawCompany(db, "b", "hidden")).ok).toBe(false);
    expect(await publicCompanies(db)).toEqual([]);
  });
});

describe("outreach", () => {
  it("records contact and never lists a company that objected", async () => {
    await db.insert(company).values([row("a"), row("b")]);
    const input = value(
      parseOutreach(
        form({ status: "not_contacted", lastContactAt: "2027-02-20", channel: "email", notes: "n", doNotContact: "on" }),
        today,
      ),
    );
    expect(await saveOutreach(db, "a", input)).toEqual({ ok: true });
    expect((await getCompanyDetail(db, "a"))?.outreach).toMatchObject({ channel: "email", doNotContact: true });
    expect((await nextToContact(db)).map((c) => c.id)).toEqual(["b"]);

    await saveOutreach(db, "a", { ...input, doNotContact: false });
    expect((await nextToContact(db)).map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("needs a status and refuses an unknown company", async () => {
    expect(errorFields(parseOutreach(form({}), today))).toEqual(["status"]);
    const input = value(parseOutreach(form({ status: "called" }), today));
    expect((await saveOutreach(db, "missing", input)).ok).toBe(false);
  });
});
