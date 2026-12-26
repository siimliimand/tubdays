import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { company, inquiry, referralEvent } from "@/lib/db/schema";
import { deleteOldInquiries } from "@/lib/inquiry/retention";
import { DAILY_JOBS } from "../../worker/jobs";
import { db, migrate, reset, row } from "./admin-helpers";

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.insert(company).values(row("a"));
});

const request = (createdAt: string) => ({
  id: createdAt,
  companyId: "a",
  dateFrom: "2027-06-12",
  dateTo: "2027-06-13",
  place: "Tartu",
  name: "Mari",
  email: "mari@example.com",
  createdAt,
});
const left = async () => (await db.select({ id: inquiry.id }).from(inquiry)).map((r) => r.id).sort();

describe("inquiry-retention", () => {
  it("is a daily job", () => {
    expect(DAILY_JOBS).toContainEqual({ name: "inquiry-retention", run: deleteOldInquiries });
  });

  it("deletes inquiries older than 12 months and keeps their referral events", async () => {
    await db
      .insert(inquiry)
      .values([
        request("2027-03-01T12:00:00.000Z"),
        request("2027-03-02T00:59:59.000Z"),
        request("2027-03-02T01:00:00.000Z"),
        request("2028-03-01T12:00:00.000Z"),
      ]);
    await db
      .insert(referralEvent)
      .values({ companyId: "a", type: "inquiry", page: "/", channel: "portal", createdAt: "2027-03-01T12:00:00.000Z" });

    await deleteOldInquiries({ env, now: new Date("2028-03-02T01:00:00.000Z") });

    expect(await left()).toEqual(["2027-03-02T01:00:00.000Z", "2028-03-01T12:00:00.000Z"]);
    expect(await db.select().from(referralEvent)).toHaveLength(1);
  });
});
