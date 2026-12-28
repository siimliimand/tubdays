/** Reminders, expiry, completion and erasure. All companies here are fictional. */
import { introspectWorkflowInstance } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { keepBookings } from "@/lib/booking/job";
import { planSteps, runStep, type StepName } from "@/lib/booking/steps";
import { booking } from "@/lib/db/schema";
import { sendEmail, type SendEmailInput } from "@/lib/email";
import { db, migrate } from "./admin-helpers";
import { bookableCompany, cleanDatabase, NOW } from "./booking-requests-setup";

vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const send = vi.mocked(sendEmail);
const vars = env as unknown as Record<string, string | undefined>;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const testEnv = () => env as unknown as Cloudflare.Env;
const mails = () => send.mock.calls.map(([mail]) => mail as SendEmailInput);
const only = async (id = "b1") => (await db.select().from(booking).where(eq(booking.id, id)))[0];
const at = (ms: number) => new Date(NOW.getTime() + ms);

/** A request made at `NOW` for a rental ten days later. */
const entry = (id: string, over: Partial<typeof booking.$inferInsert> = {}) =>
  db.insert(booking).values({
    id,
    companyId: "acme",
    productId: "acme-p",
    unitId: "acme-1",
    channel: "portal",
    status: "request",
    startDate: "2027-06-11",
    endDate: "2027-06-12",
    startsAt: NOW.getTime() + 10 * DAY,
    endsAt: NOW.getTime() + 11 * DAY,
    blockStart: NOW.getTime() + 10 * DAY,
    blockEnd: NOW.getTime() + 11 * DAY,
    fulfilment: "delivery",
    address: "Riia 1",
    lat: 58.37,
    lng: 26.71,
    customerName: "Mari Maasikas",
    customerEmail: "mari@example.com",
    customerPhone: "+372 5555 1234",
    notes: "Uksekood 1234",
    priceTotal: 10_000,
    priceSnapshot: { productName: "Suur tünn", lines: [] },
    termsSnapshot: { rentalTerms: "", cancellationPolicy: "", deliveryFrom: "10:00", deliveryTo: "12:00", pickupBy: "11:00" },
    createdAt: NOW.toISOString(),
    requestedAt: NOW.getTime(),
    expiresAt: NOW.getTime() + DAY,
    ...over,
  });

beforeAll(migrate);
beforeEach(async () => {
  await cleanDatabase();
  await bookableCompany();
  vars.ENVIRONMENT = "production";
  send.mockReset().mockResolvedValue({ ok: true, messageId: "id" });
});
afterEach(() => {
  vars.ENVIRONMENT = "test";
});

const step = (name: StepName, ms: number) => runStep(db, testEnv(), "b1", name, at(ms));

describe("the steps", () => {
  it("are planned in order with nothing personal in them", async () => {
    await entry("b1");
    const plan = await planSteps(db, "b1");
    expect(plan).toEqual([
      { name: "remind company", at: NOW.getTime() + 8 * HOUR },
      { name: "expire", at: NOW.getTime() + DAY },
      { name: "remind customer", at: NOW.getTime() + 8 * DAY },
      { name: "complete", at: NOW.getTime() + 11 * DAY },
    ]);
  });

  it("remind the company after 8 hours, then expire and tell both", async () => {
    await entry("b1");
    expect(await step("remind company", 8 * HOUR)).toBe(false);
    expect(mails().map((mail) => mail.to)).toEqual(["owner@acme.example"]);
    send.mockClear();
    expect(await step("expire", DAY)).toBe(true);
    expect((await only()).status).toBe("expired");
    expect(mails().map((mail) => mail.to).sort()).toEqual(["mari@example.com", "owner@acme.example"]);
  });

  it("send no reminder or expiry once the company has answered", async () => {
    await entry("b1", { status: "confirmed", decidedAt: at(HOUR).toISOString() });
    await step("remind company", 8 * HOUR);
    await step("expire", DAY);
    expect(mails()).toEqual([]);
    expect((await only()).status).toBe("confirmed");
  });

  it("remind the customer of a booking confirmed early enough, and complete it after the end", async () => {
    await entry("b1", { status: "confirmed", decidedAt: at(HOUR).toISOString() });
    await step("remind customer", 8 * DAY);
    expect(mails().map((mail) => mail.to)).toEqual(["mari@example.com"]);
    expect(await step("complete", 11 * DAY)).toBe(true);
    expect((await only()).status).toBe("completed");
  });

  it("do not remind of a booking confirmed within the two days", async () => {
    await entry("b1", { status: "confirmed", decidedAt: at(9 * DAY).toISOString() });
    await step("remind customer", 9 * DAY);
    expect(mails()).toEqual([]);
  });
});

describe("the workflow", () => {
  it("runs the steps of its booking", async () => {
    // Real times: the instance reads the real clock. The hold is already over.
    const now = Date.now();
    await entry("b1", { requestedAt: now - 25 * HOUR, expiresAt: now - HOUR, startsAt: now + DAY, blockStart: now + DAY, blockEnd: now + 2 * DAY });
    await using instance = await introspectWorkflowInstance(env.BOOKING_WORKFLOW, "b1");
    await instance.modify(async (m) => {
      await m.disableSleeps();
    });
    await env.BOOKING_WORKFLOW.create({ id: "b1", params: { id: "b1" } });
    await instance.waitForStatus("complete");
    expect((await only()).status).toBe("expired");
  });
});

describe("the daily job", () => {
  const run = (ms: number) => keepBookings({ env: testEnv(), now: at(ms) });
  const personal = ({ customerName, customerEmail, customerPhone, address, lat, lng, notes }: typeof booking.$inferSelect) => [
    customerName,
    customerEmail,
    customerPhone,
    address,
    lat,
    lng,
    notes,
  ];
  const erased = async (id = "b1") => personal(await only(id)).every((value) => value === null);

  it("expires and completes what no workflow did", async () => {
    await entry("b1");
    await entry("b2", { status: "confirmed", blockStart: NOW.getTime() - DAY, blockEnd: NOW.getTime() });
    await run(DAY);
    expect([(await only("b1")).status, (await only("b2")).status]).toEqual(["expired", "completed"]);
    expect(mails()).toHaveLength(2);
  });

  it("erases an unconfirmed form after a day", async () => {
    await entry("b1", { status: "unverified" });
    await run(DAY - 1);
    expect(await erased()).toBe(false);
    await run(DAY + 1);
    expect(await erased()).toBe(true);
  });

  it.each(["declined", "expired", "cancelled_by_customer", "cancelled_by_company"] as const)(
    "erases a %s booking after 90 days",
    async (status) => {
      await entry("b1", { status, decidedAt: NOW.toISOString(), cancelReason: "Mari haigestus" });
      await run(90 * DAY - 1);
      expect(await erased()).toBe(false);
      await run(90 * DAY + 1);
      expect(await erased()).toBe(true);
      expect((await only()).cancelReason).toBeNull();
    },
  );

  it("erases a completed rental 12 months after its end, keeping dates and price", async () => {
    await entry("b1", { status: "completed" });
    await run(11 * DAY + 364 * DAY);
    expect(await erased()).toBe(false);
    await run(11 * DAY + 367 * DAY);
    expect(await erased()).toBe(true);
    expect(await only()).toMatchObject({ startDate: "2027-06-11", endDate: "2027-06-12", priceTotal: 10_000, status: "completed" });
  });
});
