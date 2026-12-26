import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { todayInTallinn } from "@/lib/admin/dates";
import { referralCounts, stalePrices } from "@/lib/admin/reports";
import { company, product, publicPrice, referralEvent } from "@/lib/db/schema";
import { REFERRAL_TYPES } from "@/lib/db/validation";
import { addDays, localDate } from "@/lib/pricing";
import { db, migrate, reset, row } from "./admin-helpers";

beforeAll(migrate);
beforeEach(async () => {
  await reset();
});

const today = localDate("2027-08-01");

describe("freshness", () => {
  const price = (companyId: string, age: number, extra: { productId?: string } = {}) => ({
    companyId,
    amount: 8000 + age,
    sourceUrl: "https://example.com",
    checkedAt: addDays(today, -age),
    ...extra,
  });

  it("lists prices over 90 days old and marks those over 180 as hidden", async () => {
    await db.insert(company).values([row("a"), row("b", { status: "claimed" })]);
    await db.insert(publicPrice).values([price("a", 90), price("a", 91), price("b", 180), price("b", 200)]);
    expect((await stalePrices(db, today)).map((p) => [p.age, p.hidden])).toEqual([
      [200, true],
      [180, false],
      [91, false],
    ]);
  });

  it("leaves out prices nobody sees anyway", async () => {
    await db
      .insert(company)
      .values([row("a"), row("hidden", { status: "hidden" }), row("removed", { status: "removed" })]);
    await db.insert(product).values({ id: "off", companyId: "a", type: "sauna", name: "Saun", active: false });
    await db
      .insert(publicPrice)
      .values([price("hidden", 200), price("removed", 200), price("a", 200, { productId: "off" })]);
    expect(await stalePrices(db, today)).toEqual([]);
  });

  it("takes today from Estonia", () => {
    expect(todayInTallinn(new Date("2027-08-01T22:30:00Z"))).toBe("2027-08-02");
  });
});

describe("referral counts", () => {
  const now = new Date("2027-08-01T12:00:00Z");

  it("shows zero for every type when there are no events", async () => {
    const report = await referralCounts(db, now);
    expect(report.companies).toEqual([]);
    expect(report.totals).toEqual(REFERRAL_TYPES.map((type) => ({ type, counts: [0, 0, 0] })));
  });

  it("counts per company and type over 7, 30 and 90 days", async () => {
    await db.insert(company).values([row("a"), row("b")]);
    const event = (companyId: string, type: "view" | "phone_reveal", daysAgo: number) => ({
      companyId,
      type,
      page: "/",
      channel: "portal" as const,
      createdAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
    });
    await db
      .insert(referralEvent)
      .values([
        event("a", "view", 1),
        event("a", "view", 20),
        event("a", "view", 60),
        event("a", "view", 91),
        event("a", "phone_reveal", 2),
        event("b", "view", 45),
      ]);

    const report = await referralCounts(db, now);
    expect(report.companies.map((c) => [c.companyName, c.type, c.counts])).toEqual([
      ["a", "phone_reveal", [1, 1, 1]],
      ["a", "view", [1, 2, 3]],
      ["b", "view", [0, 0, 1]],
    ]);
    expect(report.totals.find((t) => t.type === "view")?.counts).toEqual([1, 2, 4]);
  });
});
