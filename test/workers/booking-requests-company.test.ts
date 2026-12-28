/** The company's side of booking requests, and who may do it. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addBooking, decide } from "@/app/minu/[slug]/broneeringud/actions";
import BookingsPage from "@/app/minu/[slug]/broneeringud/page";
import { acceptedCurrentTerms, acceptTerms } from "@/lib/account/edit";
import { SESSION_COOKIE } from "@/lib/account/session";
import { TERMS_VERSION } from "@/lib/account/terms";
import { createSession } from "@/lib/account/users";
import { findBookingCompany } from "@/lib/booking/company";
import { addManualBooking, companyBookings, decideBooking, futureBookingCount } from "@/lib/booking/manage";
import { block, booking, companyUser } from "@/lib/db/schema";
import { sendEmail, type SendEmailInput } from "@/lib/email";
import { db, form, migrate } from "./admin-helpers";
import { bookableCompany, cleanDatabase, NOW } from "./booking-requests-setup";

const cookies = vi.hoisted(() => new Map<string, string>());

vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (cookies.has(name) ? { name, value: cookies.get(name)! } : undefined),
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

const send = vi.mocked(sendEmail);
const vars = env as unknown as Record<string, string | undefined>;
const HOUR = 3_600_000;
const created = vi.fn();
const testEnv = () => ({ ...env, BOOKING_WORKFLOW: { create: created } }) as unknown as Cloudflare.Env;
const mails = () => send.mock.calls.map(([mail]) => mail as SendEmailInput);
const only = async (id = "b1") => (await db.select().from(booking).where(eq(booking.id, id)))[0];

const entry = (id: string, over: Partial<typeof booking.$inferInsert> = {}) =>
  db.insert(booking).values({
    id,
    companyId: "acme",
    productId: "acme-p",
    unitId: "acme-1",
    channel: "portal",
    status: "request",
    startDate: "2027-06-12",
    endDate: "2027-06-13",
    startsAt: Date.parse("2027-06-12T07:00:00Z"),
    endsAt: Date.parse("2027-06-13T08:00:00Z"),
    blockStart: Date.parse("2027-06-12T07:00:00Z"),
    blockEnd: Date.parse("2027-06-13T08:00:00Z"),
    fulfilment: "pickup",
    customerName: "Mari Maasikas",
    customerEmail: "mari@example.com",
    priceTotal: 8000,
    priceSnapshot: { productName: "Suur tünn", lines: [] },
    termsSnapshot: { rentalTerms: "", cancellationPolicy: "", deliveryFrom: "10:00", deliveryTo: "12:00", pickupBy: "11:00" },
    createdAt: NOW.toISOString(),
    requestedAt: NOW.getTime(),
    expiresAt: NOW.getTime() + 24 * HOUR,
    ...over,
  });

const manual = (fields: Record<string, string> = {}) =>
  form({
    slug: "acme",
    unitId: "acme-1",
    startDate: "2027-06-20",
    endDate: "2027-06-21",
    fulfilment: "delivery",
    name: "Jüri",
    ...fields,
  });

const signIn = async (userId: string) => cookies.set(SESSION_COOKIE, await createSession(db, userId, new Date()));

beforeAll(migrate);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  cookies.clear();
  await cleanDatabase();
  await bookableCompany();
  await bookableCompany("other", "Other Saunad");
  vars.ENVIRONMENT = "production";
  send.mockReset().mockResolvedValue({ ok: true, messageId: "id" });
  created.mockReset();
});
afterEach(() => {
  vars.ENVIRONMENT = "test";
  vi.useRealTimers();
});

const act = (id: string, decision: "confirm" | "decline" | "cancelByCompany", reason = "", company = "acme", now = NOW) =>
  decideBooking(db, testEnv(), company, { id, decision, reason }, now);

describe("decisions", () => {
  it("confirms a held request and tells both sides", async () => {
    await entry("b1");
    expect(await act("b1", "confirm")).toBe("done");
    expect((await only()).status).toBe("confirmed");
    expect(mails().map((mail) => mail.to).sort()).toEqual(["mari@example.com", "owner@acme.example"]);
  });

  it("refuses to confirm after the hold ran out, and shows it as expired", async () => {
    await entry("b1", { expiresAt: NOW.getTime() });
    expect(await act("b1", "confirm")).toBe("refused");
    expect(mails()).toEqual([]);
    expect((await companyBookings(db, "acme", NOW)).history.map((row) => row.id)).toEqual(["b1"]);
    expect((await companyBookings(db, "acme", NOW)).requests).toEqual([]);
  });

  it("refuses another company's booking", async () => {
    await entry("b1");
    for (const decision of ["confirm", "decline", "cancelByCompany"] as const) {
      expect(await act("b1", decision, "x", "other")).toBe("refused");
    }
    expect((await only()).status).toBe("request");
  });

  it("cancels a confirmed booking only with a reason, which the customer is told", async () => {
    await entry("b1", { status: "confirmed" });
    expect(await act("b1", "cancelByCompany", "  ")).toBe("noReason");
    expect(await act("b1", "cancelByCompany", "Tünn läks katki")).toBe("done");
    expect(await only()).toMatchObject({ status: "cancelled_by_company", cancelReason: "Tünn läks katki" });
    expect(mails().find((mail) => mail.to === "mari@example.com")?.text).toContain("Tünn läks katki");
  });
});

describe("manual bookings", () => {
  const add = (fields: Record<string, string> = {}) => addManualBooking(db, testEnv(), "acme", manual(fields), NOW);

  it("is confirmed at once, holds the unit and writes to a customer with an address", async () => {
    expect(await add({ email: "Juri@Example.com", price: "89,50" })).toEqual({ ok: true });
    const [row] = await db.select().from(booking);
    expect(row).toMatchObject({ status: "confirmed", channel: "manual", unitId: "acme-1", priceTotal: 8950 });
    expect(row.customerEmail).toBe("juri@example.com");
    expect(created).toHaveBeenCalledWith({ id: row.id, params: { id: row.id } });
    expect(mails().find((mail) => mail.to === "juri@example.com")?.text).toContain("/broneering/");
  });

  it("needs only a name", async () => {
    expect(await add()).toEqual({ ok: true });
    expect(mails().map((mail) => mail.to)).toEqual(["owner@acme.example"]);
  });

  it("is refused over a booking, a hold or a block, and leaves nothing behind", async () => {
    await entry("b1", { startDate: "2027-06-20", blockStart: Date.parse("2027-06-20T07:00:00Z"), blockEnd: Date.parse("2027-06-21T08:00:00Z") });
    expect(await add()).toMatchObject({ ok: false, errors: { form: expect.any(String) } });
    expect(await db.select().from(booking)).toHaveLength(1);

    await db.delete(booking);
    await db.insert(block).values({ unitId: "acme-1", start: Date.parse("2027-06-21T00:00:00Z"), end: Date.parse("2027-06-22T00:00:00Z") });
    expect((await add()).ok).toBe(false);
    expect(await db.select().from(booking)).toEqual([]);
  });

  it("takes no other company's unit", async () => {
    expect(await add({ unitId: "other-1" })).toMatchObject({ ok: false, errors: { unitId: expect.any(String) } });
  });
});

describe("access to /minu/[slug]/broneeringud", () => {
  const page = (slug = "acme") =>
    BookingsPage({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });

  it("needs a login", async () => {
    await expect(page()).rejects.toThrow("REDIRECT /sisene");
    await expect(decide(form({ slug: "acme", id: "b1", decision: "confirm" }))).rejects.toThrow("REDIRECT /sisene");
    await expect(addBooking({}, manual())).rejects.toThrow("REDIRECT /sisene");
  });

  it("is not found for another company's user", async () => {
    await entry("b1");
    await signIn("other-u");
    await expect(page()).rejects.toThrow("NOT_FOUND");
    await expect(decide(form({ slug: "acme", id: "b1", decision: "confirm" }))).rejects.toThrow("NOT_FOUND");
    await expect(addBooking({}, manual())).rejects.toThrow("NOT_FOUND");
    // Their own company's page gives no way to this booking either.
    await expect(decide(form({ slug: "other", id: "b1", decision: "confirm" }))).rejects.toThrow("tulemus=refused");
    expect((await only()).status).toBe("request");
  });

  it("changes nothing for a user who has not accepted the terms", async () => {
    await entry("b1");
    await db.update(companyUser).set({ termsVersion: null, termsAcceptedAt: null }).where(eq(companyUser.companyId, "acme"));
    await signIn("acme-u");
    await expect(page()).rejects.toThrow("REDIRECT /minu/acme");
    await expect(decide(form({ slug: "acme", id: "b1", decision: "confirm" }))).rejects.toThrow("REDIRECT /minu/acme");
    expect((await addBooking({}, manual())).errors).toHaveProperty("form");
    expect((await only()).status).toBe("request");
  });

  it("lists the requests of the company only, without unconfirmed forms", async () => {
    await entry("b1");
    await entry("b2", { status: "unverified", customerName: "Keegi Teine", unitId: null });
    await entry("b3", { companyId: "other", productId: "other-p", unitId: "other-1", customerName: "Võõras" });
    await signIn("acme-u");
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("Mari Maasikas");
    expect(html).not.toMatch(/Keegi Teine|Võõras/);
  });
});

describe("the emails of an ended portal request", () => {
  const toCustomer = () => mails().find((mail) => mail.to === "mari@example.com")!.text;

  it("link to a search for the same dates and place", async () => {
    await entry("b1", { fulfilment: "delivery", address: "Riia 1", lat: 58.3712, lng: 26.7151 });
    await act("b1", "decline");
    expect(toCustomer()).toMatch(/https:\/\/tubdays\.com\/otsi\?lat=58\.3\d*&lng=26\.7\d*&kuupaev=2027-06-12/);
  });

  it("offer only the company on a widget booking", async () => {
    await entry("b1", { channel: "widget" });
    await act("b1", "decline");
    expect(toCustomer()).not.toContain("/otsi");
    expect(toCustomer()).toContain("info@acme.example");
  });
});

describe("the company terms", () => {
  const accepted = async () =>
    (await db.select().from(companyUser).where(eq(companyUser.userId, "acme-u")))[0].termsVersion;

  it("can be accepted again when they have changed, which booking needs", async () => {
    await db.update(companyUser).set({ termsVersion: "2026-12-26" }).where(eq(companyUser.userId, "acme-u"));
    expect(await acceptedCurrentTerms(db, "acme", "acme-u")).toBe(false);
    expect(await findBookingCompany(db, "acme", NOW)).toBeNull();

    await acceptTerms(db, "acme", "acme-u", NOW);
    expect(await accepted()).toBe(TERMS_VERSION);
    expect(await findBookingCompany(db, "acme", NOW)).not.toBeNull();
  });
});

describe("future confirmed bookings", () => {
  it("are counted for the admin's warning: confirmed, not over, of that company", async () => {
    await entry("b1", { status: "confirmed" });
    await entry("b2", { status: "request" });
    await entry("b3", {
      status: "confirmed",
      blockStart: NOW.getTime() - 2 * HOUR,
      blockEnd: NOW.getTime() - HOUR,
    });
    expect(await futureBookingCount(db, "acme", NOW)).toBe(1);
    expect(await futureBookingCount(db, "other", NOW)).toBe(0);
  });
});
