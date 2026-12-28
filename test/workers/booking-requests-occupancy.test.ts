/** Bookings as part of what occupies a unit. All companies here are fictional. */
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { asInstant } from "@/lib/availability";
import { unitOccupancy } from "@/lib/booking-setup/occupancy";
import { booking, company, product, unit } from "@/lib/db/schema";
import { db, migrate, reset, row } from "./admin-helpers";

const NOW = asInstant(Date.parse("2027-04-10T09:00:00Z"));
const HOUR = 3_600_000;
const WEEK = { start: asInstant(NOW - 72 * HOUR), end: asInstant(NOW + 72 * HOUR) };

const entry = (id: string, over: Partial<typeof booking.$inferInsert>) =>
  db.insert(booking).values({
    id,
    companyId: "acme",
    productId: "p",
    unitId: "u",
    channel: "portal",
    startDate: "2027-04-10",
    endDate: "2027-04-11",
    startsAt: NOW,
    endsAt: NOW + HOUR,
    blockStart: NOW,
    blockEnd: NOW + HOUR,
    fulfilment: "pickup",
    priceSnapshot: { productName: "Tünn", lines: [] },
    termsSnapshot: { rentalTerms: "", cancellationPolicy: "", deliveryFrom: "10:00", deliveryTo: "12:00", pickupBy: "11:00" },
    createdAt: "2027-04-01T00:00:00.000Z",
    ...over,
  });

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.insert(company).values(row("acme"));
  await db.insert(product).values({ id: "p", companyId: "acme", type: "wood_tub", name: "Tünn" });
  await db.insert(unit).values({ id: "u", productId: "p", name: "Tünn 1", sortOrder: 1 });
});

describe("unitOccupancy with bookings", () => {
  it("takes confirmed bookings, holds with their end and unfinished completed ones", async () => {
    await entry("confirmed", { status: "confirmed" });
    await entry("request", { status: "request", expiresAt: NOW + 5 });
    await entry("cleaning", { status: "completed" });
    const { occupancy } = await unitOccupancy(db, "acme", WEEK, NOW);
    expect(occupancy.map((item) => item.kind).sort()).toEqual(["booking", "booking", "hold"]);
    expect(occupancy.find((item) => item.kind === "hold")).toMatchObject({ expiresAt: NOW + 5 });
  });

  it("leaves out what holds nothing", async () => {
    for (const status of ["unverified", "declined", "cancelled_by_customer", "cancelled_by_company", "expired"] as const) {
      await entry(status, { status });
    }
    await entry("over", { status: "completed", blockStart: NOW - 2 * HOUR, blockEnd: NOW });
    await entry("no-unit", { status: "confirmed", unitId: null });
    expect((await unitOccupancy(db, "acme", WEEK, NOW)).occupancy).toEqual([]);
  });
});
