/** The customer's side of a booking request. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import BookingStatusPage from "@/app/broneering/[token]/page";
import { findBookingCompany } from "@/lib/booking/company";
import { cancelBooking, verifyBooking } from "@/lib/booking/customer";
import { makeOffer } from "@/lib/booking/offer";
import { submitBooking, type Visitor } from "@/lib/booking/submit";
import { booking, productRate, referralEvent } from "@/lib/db/schema";
import { sendEmail, type SendEmailInput } from "@/lib/email";
import { db, form, migrate } from "./admin-helpers";
import { ADDRESS, bookableCompany, cleanDatabase, geocoder, NOW } from "./booking-requests-setup";

vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const send = vi.mocked(sendEmail);
const vars = env as unknown as Record<string, string | undefined>;
const HOUR = 3_600_000;

const created = vi.fn();
const testEnv = () => ({ ...env, BOOKING_WORKFLOW: { create: created } }) as unknown as Cloudflare.Env;

const mails = () => send.mock.calls.map(([mail]) => mail as SendEmailInput);
const stored = () => db.select().from(booking);
const only = async () => (await stored())[0];
const tokenOf = (mail: SendEmailInput) => /\/broneering\/([\w-]+)/.exec(mail.text)![1];
const later = (ms: number) => new Date(NOW.getTime() + ms);

beforeAll(migrate);
beforeEach(async () => {
  await cleanDatabase();
  await bookableCompany();
  vars.ENVIRONMENT = "production";
  vars.TURNSTILE_SECRET_KEY = "secret";
  send.mockReset().mockResolvedValue({ ok: true, messageId: "id" });
  created.mockReset();
  // Cloudflare's answer to the robot check: only the token "good" passes.
  vi.stubGlobal("fetch", async (_url: string, init: { body: FormData }) =>
    Response.json({ success: init.body.get("response") === "good" }),
  );
});
afterEach(() => {
  vars.ENVIRONMENT = "test";
  delete vars.TURNSTILE_SECRET_KEY;
  delete vars.EMAIL_TEST_RECIPIENT;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

let nextIp = 0;
/** Each submission has its own address unless given one, so the rate limit doesn't add up. */
function submit(
  fields: Record<string, string | string[]> = {},
  { ip = `10.2.0.${++nextIp}`, ...visitor }: Partial<Visitor> = {},
  channel: "portal" | "widget" | "link" = "portal",
  now = NOW,
) {
  return submitBooking(
    form({
      productId: "acme-p",
      startDate: "2027-06-12",
      endDate: "2027-06-13",
      fulfilment: "pickup",
      name: "Mari Maasikas",
      email: "Mari@Example.com",
      phone: "+372 5555 1234",
      notes: "Vaata https://spam.example/x",
      accept: "on",
      total: "8000",
      "cf-turnstile-response": "good",
      ...fields,
    }),
    { slug: "acme", channel },
    { ip, origin: "https://tubdays.com", host: "tubdays.com", ...visitor },
    geocoder,
    now,
  );
}

/** Submits and returns the token of the emailed link. */
async function request(fields: Record<string, string | string[]> = {}, channel: "portal" | "widget" | "link" = "portal") {
  send.mockClear();
  expect(await submit(fields, {}, channel)).toEqual({ result: "sent" });
  const token = tokenOf(mails()[0]);
  send.mockClear();
  return token;
}

const verify = (token: string, now = later(60_000)) => verifyBooking(db, testEnv(), token, now);

const page = async (token: string, tulemus?: string) =>
  renderToStaticMarkup(
    await BookingStatusPage({ params: Promise.resolve({ token }), searchParams: Promise.resolve({ tulemus }) }),
  );

describe("submitting", () => {
  it("stores an unverified booking that holds nothing and emails only the customer", async () => {
    expect(await submit()).toEqual({ result: "sent" });
    expect(await stored()).toMatchObject([
      {
        companyId: "acme",
        status: "unverified",
        channel: "portal",
        unitId: null,
        customerEmail: "mari@example.com",
        priceTotal: 8000,
        priceSnapshot: { productName: "Suur tünn" },
        expiresAt: NOW.getTime() + HOUR,
      },
    ]);
    expect(mails()).toHaveLength(1);
    expect(mails()[0]).toMatchObject({ to: "mari@example.com" });
    // Anyone can type any address: the first email carries nothing the sender wrote.
    expect(mails()[0].text).not.toMatch(/Mari Maasikas|spam\.example|5555/);
    expect(created).not.toHaveBeenCalled();
  });

  it("takes the delivery address from the address search and prices the delivery", async () => {
    expect(await submit({ fulfilment: "delivery", address: ADDRESS, addressQuery: "Riia 1", total: "10000" })).toEqual({
      result: "sent",
    });
    expect(await only()).toMatchObject({ address: ADDRESS, lat: 58.3712, fulfilment: "delivery", priceTotal: 10000 });
  });

  it("refuses an address the search does not know", async () => {
    const result = await submit({ fulfilment: "delivery", address: "Kuskil 1", total: "10000" });
    expect(result.errors).toHaveProperty("address");
    expect(await stored()).toEqual([]);
  });

  it.each([
    ["another site", { origin: "https://evil.example" }, {}],
    ["no origin", { origin: null }, {}],
    ["a failed robot check", {}, { "cf-turnstile-response": "bad" }],
    ["a total the server does not get", {}, { total: "1" }],
    ["a past date", {}, { startDate: "2027-05-01", endDate: "2027-05-02" }],
    ["no acceptance of the terms", {}, { accept: "" }],
    ["no phone", {}, { phone: "" }],
    ["an unknown extra", {}, { extra: "nope:1" }],
  ])("refuses %s", async (_name, visitor, fields) => {
    const result = await submit(fields as Record<string, string>, visitor);
    expect(result.result).toBeUndefined();
    expect(await stored()).toEqual([]);
    expect(mails()).toEqual([]);
  });

  it("limits how often one client may submit", async () => {
    const results = [];
    for (let i = 0; i < 8; i++) {
      results.push(await submit({ email: `a${i}@example.com` }, { ip: "10.9.9.9" }));
    }
    expect(results.filter((r) => r.result === "sent")).toHaveLength(5);
  });

  it("allows one email address three unanswered requests", async () => {
    for (let i = 0; i < 3; i++) expect(await submit()).toEqual({ result: "sent" });
    expect((await submit()).error).toBeTruthy();
    expect(await stored()).toHaveLength(3);
    // Unconfirmed links run out after an hour and count no more.
    expect(await submit({}, {}, "portal", later(HOUR + 1))).toEqual({ result: "sent" });
  });

  it("stores nothing when the link could not be sent", async () => {
    send.mockRejectedValue(new Error("mari@example.com bounced"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await submit()).error).toBeTruthy();
    expect(await stored()).toEqual([]);
    expect(JSON.stringify(log.mock.calls)).not.toContain("mari@example.com");
  });

  it("writes outside production only to the test recipient", async () => {
    vars.ENVIRONMENT = "staging";
    vars.EMAIL_TEST_RECIPIENT = "test@example.org";
    await submit();
    expect(mails().map((mail) => mail.to)).toEqual(["test@example.org"]);
  });

  it("is closed for a company that takes no bookings", async () => {
    await db.delete(productRate);
    expect((await submit()).error).toBeTruthy();
  });

  it("says when the dates are taken", async () => {
    await verify(await request());
    const company = (await findBookingCompany(db, "acme", NOW))!;
    const selection = {
      productId: "acme-p",
      startDate: "2027-06-12",
      endDate: "2027-06-13",
      fulfilment: "pickup" as const,
      address: "",
      addressQuery: "",
      extras: [],
    };
    expect(await makeOffer(db, company, selection, geocoder, later(120_000))).toMatchObject({ ok: false, field: "startDate" });
  });
});

describe("the emailed link", () => {
  it("changes nothing when only opened", async () => {
    const token = await request();
    const html = await page(token);
    expect(html).toContain("Kinnita broneeringusoov");
    expect((await only()).status).toBe("unverified");
    expect(mails()).toEqual([]);
  });

  it("holds a unit for 24 hours, tells both sides, counts it and starts the workflow", async () => {
    const token = await request();
    expect(await verify(token)).toBe("requested");
    const row = await only();
    expect(row).toMatchObject({ status: "request", unitId: "acme-1", expiresAt: later(60_000).getTime() + 24 * HOUR });
    expect(mails().map((mail) => mail.to).sort()).toEqual(["mari@example.com", "owner@acme.example"]);
    expect(created).toHaveBeenCalledWith({ id: row.id, params: { id: row.id } });
    expect(await db.select().from(referralEvent)).toMatchObject([
      { companyId: "acme", type: "booking_request", channel: "portal", page: "/rendifirma/acme" },
    ]);
    expect(await verify(token)).toBe("done");
  });

  it("counts a widget request on the widget's page", async () => {
    await verify(await request({}, "widget"));
    expect(await db.select().from(referralEvent)).toMatchObject([{ channel: "widget", page: "/vidin/acme" }]);
  });

  it("holds the last unit for one of two who confirm at once", async () => {
    const first = await request({ email: "a@example.com" });
    const second = await request({ email: "b@example.com" });
    const results = await Promise.all([verify(first), verify(second)]);
    expect(results.sort()).toEqual(["requested", "taken"]);
    expect((await stored()).map((row) => row.status).sort()).toEqual(["request", "unverified"]);
  });

  it("is dead after an hour", async () => {
    const token = await request();
    expect(await verify(token, later(HOUR))).toBe("gone");
    expect((await only()).status).toBe("unverified");
  });

  it("keeps the price shown although the rate changed", async () => {
    const token = await request();
    await db.update(productRate).set({ weekday: 99_000, weekend: 99_000 }).where(eq(productRate.productId, "acme-p"));
    await verify(token);
    expect((await only()).priceTotal).toBe(8000);
    expect(mails()[0].text).toContain("80\u00a0€");
  });
});

describe("cancelling by the customer", () => {
  it("frees the unit and tells the company", async () => {
    const token = await request();
    await verify(token);
    send.mockClear();
    expect(await cancelBooking(db, testEnv(), token, later(2 * 60_000))).toBe(true);
    expect((await only()).status).toBe("cancelled_by_customer");
    expect(mails().map((mail) => mail.to).sort()).toEqual(["mari@example.com", "owner@acme.example"]);
    expect(await verify(await request({ email: "b@example.com" }))).toBe("requested");
  });

  it("needs the booking's own token", async () => {
    await verify(await request());
    expect(await cancelBooking(db, testEnv(), "guess", NOW)).toBe(false);
    await expect(page("guess")).rejects.toThrow("NOT_FOUND");
    expect((await only()).status).toBe("request");
  });
});

describe("the status page", () => {
  const links = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);

  it.each(["widget", "link"] as const)("of a %s booking links only to that company", async (channel) => {
    const token = await request({}, channel);
    await verify(token);
    for (const html of [await page(token), await page(token, "requested")]) {
      expect(links(html)).toEqual(["tel:+37250000001", "mailto:info@acme.example"]);
    }
  });

  it("of a portal booking links home as well", async () => {
    expect(links(await page(await request()))).toContain("/");
  });
});
