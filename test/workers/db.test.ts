/// <reference types="@cloudflare/vitest-plugin/types" />
/// <reference types="vite/client" />
import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb } from "@/lib/db/client";
import { seedPlaces } from "@/lib/db/import/places";
import { formatReport, loadState, runImport, type SqlRunner } from "@/lib/db/import/run";
import { csv } from "@/lib/db/import/test-csv";
import { companiesInBoundingBox, nextToContact, publicCompanies } from "@/lib/db/queries";
import { recordReferralEvent } from "@/lib/db/referral";
import { company, outreach, place, referralEvent } from "@/lib/db/schema";
import { PLACES } from "@/lib/geo";

const files = import.meta.glob<string>("../../migrations/*.sql", { query: "?raw", import: "default", eager: true });
const migrations = Object.entries(files)
  .sort()
  .map(([name, sql]) => ({ name, queries: sql.split("--> statement-breakpoint").map((q) => q.trim()) }));

const db = createDb(env.DB);

const runner: SqlRunner = {
  async query(statements) {
    const results = await env.DB.batch<Record<string, unknown>>(statements.map((s) => env.DB.prepare(s)));
    return results.map((r) => r.results);
  },
  async execute(statements) {
    await env.DB.batch(statements.map((s) => env.DB.prepare(s)));
  },
};

beforeAll(() => applyD1Migrations(env.DB, migrations));
// Children go with their company (ON DELETE CASCADE).
beforeEach(async () => {
  await db.delete(company);
});

const at = (day: number) => ({ now: new Date(`2027-02-${String(day).padStart(2, "0")}T12:00:00Z`) });

const full = {
  name: "Võru Tünn? O'Brien; -- test",
  description: 'Kaks rida,\nteine "rida"; DROP TABLE company;',
  phone: "+372 5000 0001",
  website: "example.com",
  service_radius_km: "40",
  service_counties: "Võrumaa",
  products: "wood_tub:6; wood_tub:8; sauna",
  delivery_type: "per_km",
  delivery_per_km: "0,80",
  self_pickup: "yes",
  price_wood_tub: "89 €",
  price_from: "80",
  price_source_url: "example.com/hinnad",
};

describe("import", () => {
  it("writes a company with its facts and sources", async () => {
    const report = await runImport(csv(full), runner, at(1));
    expect(report).toMatchObject({ valid: 1, invalid: 0, errors: [] });
    expect(report.created).toEqual([{ row: 2, slug: "voru-tunn-o-brien-test", name: full.name }]);

    const state = await loadState(runner);
    expect(state.company[0]).toMatchObject({
      name: full.name,
      description: full.description,
      priceStatus: "public_from",
      lastCheckedAt: "2027-01-15",
      status: "unclaimed",
      dataSource: "public",
    });
    expect(state.product).toHaveLength(3);
    expect(state.deliveryRule[0]).toMatchObject({ type: "per_km", params: { perKm: 80 }, selfPickup: true });
    expect(state.serviceArea.map((a) => a.countyCodes)).toContainEqual(["EE-87"]);
    const prices = state.publicPrice.map((p) => [state.product.find((x) => x.id === p.productId)?.name, p.amount]);
    expect(prices).toContainEqual([undefined, 8000]);
    expect(prices).toContainEqual(["Puuküttega kümblustünn (6 inimest)", 8900]);
    expect([...new Set(state.companySource.map((s) => s.field))].sort()).toEqual(
      ["contacts", "delivery", "location", "prices", "products", "service_area"].sort(),
    );
  });

  it("gives two companies with the same name distinct slugs", async () => {
    const rows = csv({ name: "Tünnirent", lat: "59.4" }, { name: "Tünnirent", lat: "58.4" });
    const report = await runImport(rows, runner, at(1));
    expect(report.created.map((c) => c.slug)).toEqual(["tunnirent", "tunnirent-2"]);
  });

  it("changes nothing when the same file is imported again", async () => {
    const rows = csv(full, { name: "Tünnirent", lat: "59.4" }, { name: "Tünnirent", lat: "58.4" });
    await runImport(rows, runner, at(1));
    const first = await loadState(runner);

    const report = await runImport(rows, runner, at(2));
    expect(report).toMatchObject({ statementCount: 0, created: [], updated: [] });
    expect(report.unchanged).toHaveLength(3);
    expect(await loadState(runner)).toEqual(first);
  });

  it("updates changed facts and keeps the slug", async () => {
    await runImport(csv(full), runner, at(1));
    const slug = (await loadState(runner)).company[0].slug;

    const changed = { ...full, slug, name: "Uus Nimi", products: "sauna", price_wood_tub: "", price_from: "95" };
    const report = await runImport(csv(changed), runner, at(2));
    expect(report.updated).toEqual([{ row: 2, slug, changes: ["name", "products", "prices"] }]);

    const state = await loadState(runner);
    expect(state.company[0]).toMatchObject({ slug, name: "Uus Nimi", updatedAt: "2027-02-02T12:00:00.000Z" });
    expect(state.product.filter((p) => p.active).map((p) => p.type)).toEqual(["sauna"]);
    expect(state.publicPrice.map((p) => p.amount)).toEqual([9500]);
    expect((await runImport(csv(changed), runner, at(3))).statementCount).toBe(0);
  });

  it("keeps stored values when cells are blank", async () => {
    await runImport(csv(full), runner, at(1));
    const before = await loadState(runner);
    const report = await runImport(csv({ name: full.name, phone: full.phone }), runner, at(2));
    expect(report.statementCount).toBe(0);
    expect(await loadState(runner)).toEqual(before);
  });

  it("matches a renamed row without a slug by its contacts, not only its name", async () => {
    await runImport(csv({ name: "Tünnirent", phone: "5000 0001" }), runner, at(1));
    const report = await runImport(
      csv({ name: "Tünnirent", phone: "5000 0002", lat: "59.4" }),
      runner,
      at(2),
    );
    expect(report.created.map((c) => c.slug)).toEqual(["tunnirent-2"]);
  });

  it("never overwrites a company that manages its own data", async () => {
    await runImport(csv(full), runner, at(1));
    await db.update(company).set({ dataSource: "company", status: "claimed" });
    const before = await loadState(runner);

    const report = await runImport(csv({ ...full, phone: "+372 5999 9999" }), runner, at(2));
    expect(report.skippedFields).toEqual([{ row: 2, slug: before.company[0].slug, field: "phone" }]);
    expect(report.statementCount).toBe(0);
    expect(await loadState(runner)).toEqual(before);
    expect(formatReport(report, { dryRun: false })).toContain(`${before.company[0].slug}: phone`);
  });

  it("leaves removed companies removed and untouched", async () => {
    await runImport(csv(full), runner, at(1));
    await db.update(company).set({ status: "removed" });
    const report = await runImport(csv({ ...full, phone: "+372 5999 9999" }), runner, at(2));
    expect(report.removed).toHaveLength(1);
    expect(report).toMatchObject({ statementCount: 0, created: [] });
  });

  it("writes nothing on a dry run", async () => {
    const execute = vi.fn();
    const report = await runImport(csv(full), { ...runner, execute }, { ...at(1), dryRun: true });
    expect(report.created).toHaveLength(1);
    expect(report.statementCount).toBeGreaterThan(0);
    expect(execute).not.toHaveBeenCalled();
    expect(formatReport(report, { dryRun: true })).toContain("nothing was written");
  });

  it("imports the valid rows of a file with errors", async () => {
    const report = await runImport(csv({ name: "Hea" }, { name: "Halb", lat: "x" }), runner, at(1));
    expect(report).toMatchObject({ rowsRead: 2, valid: 1, invalid: 1 });
    expect((await loadState(runner)).company.map((c) => c.name)).toEqual(["Hea"]);
  });
});

const row = (slug: string, extra: Partial<typeof company.$inferInsert> = {}) => ({
  id: slug,
  slug,
  name: slug,
  lat: 58.4,
  lng: 26.7,
  createdAt: "2027-01-01T00:00:00.000Z",
  updatedAt: "2027-01-01T00:00:00.000Z",
  ...extra,
});

describe("schema constraints", () => {
  it("rejects a duplicate slug", async () => {
    await db.insert(company).values(row("a"));
    await expect(db.insert(company).values({ ...row("a"), id: "b" })).rejects.toThrow();
  });

  it.each([{ status: "gone" as never }, { registryCode: "123" }])("rejects %o", async (extra) => {
    await expect(db.insert(company).values(row("a", extra))).rejects.toThrow();
  });
});

describe("queries", () => {
  it("never returns hidden or removed companies", async () => {
    await db
      .insert(company)
      .values([row("open"), row("hidden", { status: "hidden" }), row("removed", { status: "removed" })]);
    expect((await publicCompanies(db)).map((c) => c.slug)).toEqual(["open"]);
    const box = { minLat: 58, maxLat: 59, minLng: 26, maxLng: 27 };
    expect((await companiesInBoundingBox(db, box)).map((c) => c.slug)).toEqual(["open"]);
  });

  it("filters by bounding box", async () => {
    await db.insert(company).values([row("tartu"), row("tallinn", { lat: 59.4, lng: 24.7 })]);
    const box = { minLat: 58, maxLat: 59, minLng: 26, maxLng: 27 };
    expect((await companiesInBoundingBox(db, box)).map((c) => c.slug)).toEqual(["tartu"]);
  });

  it("leaves out companies not to be contacted", async () => {
    await db
      .insert(company)
      .values(["new", "listed", "objected", "emailed"].map((slug) => row(slug)));
    await db.insert(outreach).values([
      { companyId: "listed" },
      { companyId: "objected", doNotContact: true },
      { companyId: "emailed", status: "emailed" },
    ]);
    expect((await nextToContact(db)).map((c) => c.slug)).toEqual(["listed", "new"]);
  });
});

describe("referral events", () => {
  it("stores only the allowed fields and drops the query string", async () => {
    await db.insert(company).values(row("a"));
    await recordReferralEvent(
      db,
      { companyId: "a", type: "view", page: "/otsi?asukoht=Koduaadress+1#x" },
      new Date("2027-02-01T10:00:00Z"),
    );
    expect(await db.select().from(referralEvent)).toEqual([
      { companyId: "a", type: "view", page: "/otsi", channel: "portal", createdAt: "2027-02-01T10:00:00.000Z" },
    ]);
  });

  it("refuses visitor data", async () => {
    const input = { companyId: "a", type: "view", page: "/", ip: "192.0.2.1" } as const;
    await expect(recordReferralEvent(db, input)).rejects.toThrow(/ip/);
  });
});

describe("places seed", () => {
  it("holds each place once however often it runs, and keeps page text", async () => {
    const first = await seedPlaces(PLACES, runner);
    expect(first.created).toHaveLength(PLACES.length);
    await db.update(place).set({ contentMd: "Town page text" });

    const moved = PLACES.map((p) => (p.slug === "tartu" ? { ...p, lat: 58.4 } : p));
    expect(await seedPlaces(moved, runner)).toEqual({ created: [], updated: ["tartu"], unchanged: PLACES.length - 1 });
    expect(await seedPlaces(moved, runner)).toMatchObject({ created: [], updated: [] });

    const rows = await db.select().from(place);
    expect(rows).toHaveLength(PLACES.length);
    expect(rows.find((r) => r.slug === "tartu")).toMatchObject({ lat: 58.4, contentMd: "Town page text" });
  });
});
