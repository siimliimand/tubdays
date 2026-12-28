/** The conditional statements against the rule of the availability engine. All companies here are fictional. */
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { overlapCases, type OccupancyItem } from "@/lib/availability";
import { nextStatus } from "@/lib/booking/status";
import { changeStatus, takeUnit } from "@/lib/booking/store";
import { BOOKING_STATUSES } from "@/lib/booking/types";
import { block, booking, busyInterval, calendarFeed, company, product, unit } from "@/lib/db/schema";
import { db, migrate, reset, row } from "./admin-helpers";

const NOW = Date.parse("2027-04-10T09:00:00Z");
const HOUR = 3_600_000;

const entry = async (id: string, over: Partial<typeof booking.$inferInsert> = {}) => {
  const [inserted] = await db
    .insert(booking)
    .values({
      id,
      companyId: "acme",
      productId: "p",
      channel: "portal",
      startDate: "2027-04-12",
      endDate: "2027-04-13",
      startsAt: NOW + 48 * HOUR,
      endsAt: NOW + 72 * HOUR,
      blockStart: NOW + 48 * HOUR,
      blockEnd: NOW + 72 * HOUR,
      fulfilment: "pickup",
      priceSnapshot: { productName: "Tünn", lines: [] },
      termsSnapshot: { rentalTerms: "", cancellationPolicy: "", deliveryFrom: "10:00", deliveryTo: "12:00", pickupBy: "11:00" },
      createdAt: "2027-04-01T00:00:00.000Z",
      expiresAt: NOW + HOUR,
      ...over,
    })
    .returning();
  return inserted;
};

const status = async (id: string) =>
  (await db.select({ status: booking.status }).from(booking).where(eq(booking.id, id)).get())?.status;

async function setUp() {
  await reset();
  await db.insert(company).values(row("acme"));
  await db.insert(product).values({ id: "p", companyId: "acme", type: "wood_tub", name: "Tünn" });
  await db.insert(unit).values([
    { id: "u1", productId: "p", name: "Tünn 1", sortOrder: 1 },
    { id: "u2", productId: "p", name: "Tünn 2", sortOrder: 2 },
  ]);
  await db.insert(calendarFeed).values({
    id: "f",
    companyId: "acme",
    unitId: "u1",
    label: "f",
    urlHost: "calendar.example.com",
    urlEncrypted: "v1.AAAA.AAAA",
    createdAt: "2027-01-01",
  });
}

beforeAll(migrate);
beforeEach(setUp);

/** Each shared case, with its blocks stored as blocks and again as calendar busy times. */
describe.each(["block", "calendar"] as const)("takeUnit and canInsert, blocks as %s", (source) => {
  const store = async (item: OccupancyItem, index: number) => {
    const span = { blockStart: item.start, blockEnd: item.end };
    if (item.kind === "block") {
      // The calendar in this set-up is u1's, the unit every block of the cases is on.
      return source === "block"
        ? db.insert(block).values({ unitId: item.unitId, start: item.start, end: item.end })
        : db.insert(busyInterval).values({ feedId: "f", start: item.start, end: item.end });
    }
    const held = item.kind === "hold";
    await entry(`existing-${index}`, {
      ...span,
      unitId: item.unitId,
      status: held ? "request" : "confirmed",
      expiresAt: held ? item.expiresAt : null,
    });
  };

  it.each(overlapCases)("$name", async ({ occupancy, unitId, interval, now, expected }) => {
    for (const [index, item] of occupancy.entries()) await store(item, index);
    const candidate = await entry("new", { blockStart: interval.start, blockEnd: interval.end, expiresAt: now + HOUR });
    const taken = await takeUnit(db, candidate, [unitId], { status: "request", expiresAt: now + HOUR }, now);
    expect(taken !== null).toBe(expected);
    expect(await status("new")).toBe(expected ? "request" : "unverified");
  });
});

describe("takeUnit", () => {
  const hold = { status: "request", expiresAt: NOW + HOUR } as const;

  it("gives the preferred unit, then the next, then none", async () => {
    const units = [];
    for (const id of ["a", "b", "c"]) units.push((await takeUnit(db, await entry(id), ["u1", "u2"], hold, NOW))?.unitId ?? null);
    expect(units).toEqual(["u1", "u2", null]);
  });

  it("holds the last unit for only one of two requests confirmed at once", async () => {
    const [a, b] = [await entry("a"), await entry("b")];
    const taken = await Promise.all([takeUnit(db, a, ["u1"], hold, NOW), takeUnit(db, b, ["u1"], hold, NOW)]);
    expect(taken.filter(Boolean)).toHaveLength(1);
    expect([await status("a"), await status("b")].sort()).toEqual(["request", "unverified"]);
  });

  it("takes nothing once the link ran out", async () => {
    const late = await entry("late", { expiresAt: NOW });
    expect(await takeUnit(db, late, ["u1"], hold, NOW)).toBeNull();
  });
});

describe("changeStatus", () => {
  const CHANGES = ["confirm", "decline", "cancelByCustomer", "cancelByCompany", "expire", "complete"] as const;

  it("changes exactly what nextStatus allows", async () => {
    for (const from of BOOKING_STATUSES) {
      for (const change of CHANGES) {
        for (const expiresAt of [NOW - 1, NOW, NOW + 1]) {
          for (const [blockStart, blockEnd] of [[NOW + 1, NOW + 2], [NOW - 1, NOW + 1], [NOW - 2, NOW]]) {
            await db.delete(booking);
            const times = { status: from, expiresAt, blockStart, blockEnd };
            await entry("x", { ...times, unitId: "u1" });
            const changed = await changeStatus(db, "x", change, NOW);
            expect(changed?.status ?? null, `${change} ${JSON.stringify(times)}`).toBe(nextStatus(times, change, NOW));
          }
        }
      }
    }
    // Hundreds of round trips: over the default 5 s when the whole suite runs.
  }, 30_000);

  it("does not confirm over another booking of the unit", async () => {
    await entry("held", { status: "request", unitId: "u1", expiresAt: NOW + HOUR });
    await entry("booked", { status: "confirmed", unitId: "u1" });
    expect(await changeStatus(db, "held", "confirm", NOW)).toBeNull();
  });

  it("keeps to whose booking it may be", async () => {
    await entry("x", { status: "request", unitId: "u1" });
    expect(await changeStatus(db, "x", "confirm", NOW, { only: eq(booking.companyId, "other") })).toBeNull();
    expect(await status("x")).toBe("request");
  });
});
