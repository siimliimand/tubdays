/// <reference types="@cloudflare/vitest-plugin/types" />
/// <reference types="vite/client" />
import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/lib/db/client";
import { company, deliveryRule, place, product, publicPrice, serviceArea } from "@/lib/db/schema";
import { readCompanies, readPlaceContent } from "@/lib/directory/read";

const files = import.meta.glob<string>("../../migrations/*.sql", { query: "?raw", import: "default", eager: true });
const migrations = Object.entries(files)
  .sort()
  .map(([name, sql]) => ({ name, queries: sql.split("--> statement-breakpoint").map((q) => q.trim()) }));

const db = createDb(env.DB);
const at = "2027-01-01T00:00:00.000Z";
const row = (slug: string, extra: Partial<typeof company.$inferInsert> = {}) => ({
  id: slug,
  slug,
  name: slug,
  lat: 58.4,
  lng: 26.7,
  createdAt: at,
  updatedAt: at,
  ...extra,
});

beforeAll(() => applyD1Migrations(env.DB, migrations));
beforeEach(async () => {
  await db.delete(company);
  await db.delete(place);
});

describe("readCompanies", () => {
  it("maps a company with its areas, products and prices", async () => {
    await db.insert(company).values(
      row("a", {
        description: "Kirjeldus",
        address: "Tartu",
        website: "https://example.invalid",
        phone: "5000 0001",
        email: "a@example.invalid",
        facebook: "https://facebook.com/a",
        priceStatus: "public_from",
        dataSource: "company",
        lastCheckedAt: "2027-01-15",
      }),
    );
    await db.insert(serviceArea).values([
      { companyId: "a", type: "radius", radiusKm: 40 },
      { companyId: "a", type: "county", countyCodes: ["EE-79"] },
    ]);
    await db.insert(deliveryRule).values({ companyId: "a", selfPickup: true });
    await db.insert(product).values([
      { id: "p1", companyId: "a", type: "sauna", name: "Saun", capacityPersons: 6 },
      { id: "p2", companyId: "a", type: "wood_tub", name: "Vana tünn", active: false },
    ]);
    const price = { companyId: "a", sourceUrl: "https://example.invalid/hinnad", checkedAt: "2027-01-15" };
    await db.insert(publicPrice).values([
      { ...price, amount: 9000, productId: "p1" },
      { ...price, amount: 8000 },
      // A withdrawn product's price is left out.
      { ...price, amount: 100, productId: "p2" },
    ]);

    expect(await readCompanies(db)).toEqual([
      {
        slug: "a",
        name: "a",
        description: "Kirjeldus",
        address: "Tartu",
        base: { lat: 58.4, lng: 26.7 },
        serviceAreas: [
          { type: "county", countyCodes: ["EE-79"] },
          { type: "radius", radiusKm: 40 },
        ],
        selfPickup: true,
        products: [{ type: "sauna", name: "Saun", capacityPersons: 6 }],
        priceStatus: "public_from",
        prices: [
          { amount: 8000, source: price.sourceUrl, checkedAt: price.checkedAt },
          { productType: "sauna", amount: 9000, source: price.sourceUrl, checkedAt: price.checkedAt },
        ],
        verified: true,
        availabilityKnown: false,
        lastCheckedAt: "2027-01-15",
        websiteUrl: "https://example.invalid",
        socialUrls: ["https://facebook.com/a"],
        contacts: { website: true, phone: true, email: true, facebook: true, instagram: false },
      },
    ]);
  });

  it("never holds a phone number or an email address", async () => {
    await db.insert(company).values(row("a", { phone: "5000 0001", email: "a@example.invalid" }));
    expect(JSON.stringify(await readCompanies(db))).not.toMatch(/5000 0001|a@example/);
  });

  it("leaves out hidden and removed companies and their data", async () => {
    await db
      .insert(company)
      .values([row("open"), row("claimed", { status: "claimed" }), row("hidden", { status: "hidden" }), row("removed", { status: "removed" })]);
    await db.insert(product).values({ companyId: "removed", type: "sauna", name: "Saun" });
    const companies = await readCompanies(db);
    expect(companies.map((c) => [c.slug, c.verified])).toEqual([
      ["claimed", true],
      ["open", false],
    ]);
    expect(companies.flatMap((c) => c.products)).toEqual([]);
  });

  it("works with more companies than D1 allows bound parameters", async () => {
    for (let i = 0; i < 150; i++) await db.insert(company).values(row(`c${i}`));
    expect(await readCompanies(db)).toHaveLength(150);
  });
});

describe("readPlaceContent", () => {
  it("returns written text only", async () => {
    const base = { type: "town" as const, countyCode: "EE-79", lat: 58, lng: 26 };
    await db.insert(place).values([
      { ...base, slug: "tartu", name: "Tartu", contentMd: "Tekst" },
      { ...base, slug: "elva", name: "Elva", contentMd: "  " },
    ]);
    expect(await readPlaceContent(db)).toEqual({ tartu: "Tekst" });
  });
});
