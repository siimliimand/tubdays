/** `unitOccupancy` and `bookingReady`, which the other booking changes use. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TERMS_VERSION } from "@/lib/account/terms";
import { asInstant } from "@/lib/availability";
import { runBackup } from "@/lib/backup/job";
import { splitStatements } from "@/lib/backup/sql";
import { unitOccupancy } from "@/lib/booking-setup/occupancy";
import { bookingReady, companiesWithBooking } from "@/lib/booking-setup/ready";
import {
  accountUser,
  block,
  bookingSettings,
  busyInterval,
  calendarFeed,
  company,
  companyUser,
  deliveryRule,
  product,
  productRate,
  unit,
} from "@/lib/db/schema";
import { db, migrate, reset, row } from "./admin-helpers";

const NOW = new Date("2027-04-10T09:00:00Z");
const at = (iso: string) => asInstant(Date.parse(iso));
const span = (from: string, to: string) => ({ start: at(from), end: at(to) });

/** A company with one tub that has everything booking needs. */
async function ready(slug: string) {
  await db.insert(company).values(row(slug, { status: "claimed" }));
  await db.insert(companyUser).values({
    companyId: slug,
    userId: "u1",
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: "2027-01-01",
    createdAt: "2027-01-01",
  });
  await db.insert(product).values({ id: `${slug}-p`, companyId: slug, type: "wood_tub", name: "Tünn" });
  await db.insert(productRate).values({ productId: `${slug}-p`, weekday: 8000, confirmedAt: "2027-04-01" });
  await db.insert(unit).values({ id: `${slug}-1`, productId: `${slug}-p`, name: "Tünn 1", sortOrder: 1 });
  await db.insert(deliveryRule).values({ companyId: slug, selfPickup: true });
  await db.insert(bookingSettings).values({
    companyId: slug,
    allowed: true,
    enabled: true,
    deliveryFrom: "10:00",
    deliveryTo: "12:00",
    pickupBy: "11:00",
    rentalTerms: "Tingimused",
    cancellationPolicy: "Tühistamine",
    updatedAt: "2027-04-01T00:00:00.000Z",
  });
}

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.delete(accountUser);
  await db.insert(accountUser).values({ id: "u1", email: "mari@example.com", createdAt: "2027-01-01" });
  await ready("acme");
  await ready("other");
});

const feed = (id: string, companyId: string, unitId: string | null) =>
  db.insert(calendarFeed).values({
    id,
    companyId,
    unitId,
    label: id,
    urlHost: "calendar.example.com",
    urlEncrypted: "v1.AAAA.AAAA",
    createdAt: NOW.toISOString(),
  });

describe("bookingReady", () => {
  it("is on for a company that switched it on and lacks nothing", async () => {
    expect(await bookingReady(db, "acme", NOW)).toEqual({ missing: [], enabled: true, on: true });
  });

  it("is off without the switch", async () => {
    await db.update(bookingSettings).set({ enabled: false }).where(eq(bookingSettings.companyId, "acme"));
    expect(await bookingReady(db, "acme", NOW)).toEqual({ missing: [], enabled: false, on: false });
    expect(await companiesWithBooking(db, NOW)).toEqual(new Set(["other"]));
  });

  it("is off once the rates are older than 180 days", async () => {
    const later = new Date("2027-09-29T09:00:00Z");
    expect(await bookingReady(db, "acme", later)).toEqual({ missing: ["rate"], enabled: true, on: false });
    expect(await companiesWithBooking(db, later)).toEqual(new Set());
  });

  it("is off while a calendar has no unit", async () => {
    await feed("f", "acme", null);
    expect((await bookingReady(db, "acme", NOW)).missing).toEqual(["calendars"]);
    expect(await companiesWithBooking(db, NOW, "acme")).toEqual(new Set());
    expect(await companiesWithBooking(db, NOW)).toEqual(new Set(["other"]));
  });

  it("needs the current terms", async () => {
    await db.update(companyUser).set({ termsVersion: "2020-01-01" }).where(eq(companyUser.companyId, "acme"));
    expect((await bookingReady(db, "acme", NOW)).missing).toEqual(["terms"]);
  });

  it("is off for a company it does not know", async () => {
    expect((await bookingReady(db, "nobody", NOW)).on).toBe(false);
  });
});

describe("unitOccupancy", () => {
  const weekend = span("2027-06-11T21:00:00Z", "2027-06-13T21:00:00Z");

  it("gives blocks and calendar times of the company's own units that touch the interval", async () => {
    await db.insert(unit).values({ id: "acme-2", productId: "acme-p", name: "Tünn 2", sortOrder: 2, active: false });
    await db.insert(block).values([
      { unitId: "acme-1", ...weekend, note: "Mari" },
      { unitId: "acme-1", ...span("2027-06-13T21:00:00Z", "2027-06-14T21:00:00Z") },
      { unitId: "other-1", ...weekend },
    ]);
    await feed("f", "acme", "acme-2");
    await feed("loose", "acme", null);
    await db.insert(busyInterval).values([
      { feedId: "f", ...span("2027-06-12T09:00:00Z", "2027-06-12T10:00:00Z") },
      { feedId: "loose", ...weekend },
    ]);

    const { units, occupancy } = await unitOccupancy(db, "acme", weekend, at("2027-04-10T09:00:00Z"));
    expect(units).toEqual([
      { id: "acme-1", productId: "acme-p", name: "Tünn 1", sortOrder: 1, active: true },
      { id: "acme-2", productId: "acme-p", name: "Tünn 2", sortOrder: 2, active: false },
    ]);
    expect(occupancy).toEqual([
      { kind: "block", unitId: "acme-1", ...weekend },
      { kind: "block", unitId: "acme-2", ...span("2027-06-12T09:00:00Z", "2027-06-12T10:00:00Z") },
    ]);
    expect(JSON.stringify(occupancy)).not.toContain("Mari");
  });

  it("counts the units of a withdrawn product as inactive", async () => {
    await db.update(product).set({ active: false }).where(eq(product.id, "acme-p"));
    const { units } = await unitOccupancy(db, "acme", weekend, at("2027-04-10T09:00:00Z"));
    expect(units).toMatchObject([{ active: false }]);
  });
});

describe("the new tables", () => {
  it("leave a calendar without a unit when the unit goes", async () => {
    await feed("f", "acme", "acme-1");
    await db.insert(block).values({ unitId: "acme-1", start: 1, end: 2 });
    await db.delete(unit).where(eq(unit.id, "acme-1"));
    expect(await db.select().from(calendarFeed)).toMatchObject([{ id: "f", unitId: null }]);
    expect(await db.select().from(block)).toEqual([]);
  });

  it("restore from a backup, though calendars are exported before their units", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    await feed("f", "acme", "acme-1");
    await runBackup({ env, now: NOW });
    const [{ key }] = (await env.BACKUPS.list()).objects;
    const body = (await env.BACKUPS.get(key))!.body.pipeThrough(new DecompressionStream("gzip"));
    await reset();
    await db.delete(accountUser);
    await env.DB.batch(splitStatements(await new Response(body).text()).map((sql) => env.DB.prepare(sql)));
    expect(await db.select().from(calendarFeed)).toMatchObject([{ unitId: "acme-1" }]);
    vi.restoreAllMocks();
  });
});
