/** Scenarios of the calendar-export spec. All companies and people here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/ical/[token]/route";
import { createLink, dismissBookingClash, removeLink } from "@/app/minu/[slug]/eksport/actions";
import ExportPage from "@/app/minu/[slug]/eksport/page";
import DashboardPage from "@/app/minu/[slug]/page";
import { SESSION_COOKIE } from "@/lib/account/session";
import { TERMS_VERSION } from "@/lib/account/terms";
import { createSession } from "@/lib/account/users";
import { toInstant, toLocal } from "@/lib/availability/tz";
import { asInstant, type LocalDate } from "@/lib/availability/types";
import { flagConflicts } from "@/lib/calendar-export/job";
import {
  accountUser,
  block,
  booking,
  bookingConflict,
  busyInterval,
  calendarExport,
  calendarFeed,
  company,
  companyUser,
  product,
  unit,
} from "@/lib/db/schema";
import { parseBusyIntervals } from "@/lib/ical";
import { FREQUENT_JOBS } from "../../worker/jobs";
import { db, form, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  mail: [] as { to: string; subject: string; text: string; tag: string }[],
  mailFails: false,
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (mocks.cookies.has(name) ? { name, value: mocks.cookies.get(name)! } : undefined),
    set: (name: string, value: string) => mocks.cookies.set(name, value),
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
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("@/lib/email", () => ({
  sendEmail: async (input: (typeof mocks.mail)[number]) => {
    if (mocks.mailFails) throw new Error("E_REJECTED");
    mocks.mail.push(input);
  },
}));
vi.mock("@/lib/email/recipient", () => ({ deliveryAddress: (_env: unknown, to: string) => to }));

const NOW = new Date("2027-06-01T09:00:00Z");

const at = (date: string, time = "12:00") => toInstant(date as LocalDate, time as `${number}:${number}`);

function reservation(
  id: string,
  from: string,
  to: string,
  extra: Partial<typeof booking.$inferInsert> = {},
): typeof booking.$inferInsert {
  return {
    id,
    companyId: "acme",
    unitId: "a1",
    channel: "portal",
    status: "confirmed",
    startDate: from,
    endDate: to,
    startsAt: at(from),
    endsAt: at(to),
    blockStart: at(from),
    blockEnd: at(to),
    fulfilment: "delivery",
    address: "Salajane tee 5",
    customerName: "Kati Klient",
    customerEmail: "kati@example.com",
    customerPhone: "+372 5555 0000",
    notes: "Värav on lukus",
    priceSnapshot: { productName: "Tünn", lines: [] },
    termsSnapshot: {
      rentalTerms: "t",
      cancellationPolicy: "c",
      deliveryFrom: "10:00",
      deliveryTo: "12:00",
      pickupBy: "12:00",
    },
    createdAt: "2027-05-01T00:00:00.000Z",
    ...extra,
  };
}

/** A busy time of the calendar of unit `a1`. */
const busy = (start: number, end: number, feedId = "feed-a1") => db.insert(busyInterval).values({ feedId, start, end });

beforeAll(migrate);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  await reset();
  await db.delete(accountUser);
  await db.insert(company).values([
    row("acme", { name: "Acme Tünnid", status: "claimed" }),
    row("other", { name: "Other", status: "claimed" }),
  ]);
  await db.insert(accountUser).values({ id: "u1", email: "mari@example.com", createdAt: "2027-01-01" });
  await db.insert(companyUser).values({
    companyId: "acme",
    userId: "u1",
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: "2027-01-01",
    createdAt: "2027-01-01",
  });
  await db.insert(product).values([
    { id: "pa", companyId: "acme", type: "wood_tub", name: "Puuküttega tünn" },
    { id: "po", companyId: "other", type: "wood_tub", name: "Tünn" },
  ]);
  await db.insert(unit).values([
    { id: "a1", productId: "pa", name: "Suur tünn", sortOrder: 1 },
    { id: "a2", productId: "pa", name: "Väike tünn", sortOrder: 2 },
    { id: "o1", productId: "po", name: "Võõras tünn", sortOrder: 1 },
  ]);
  await db.insert(calendarFeed).values({
    id: "feed-a1",
    companyId: "acme",
    unitId: "a1",
    label: "Suur tünn",
    urlHost: "calendar.example.com",
    urlEncrypted: "x",
    createdAt: "2027-01-01",
  });
  mocks.cookies.clear();
  mocks.cookies.set(SESSION_COOKIE, await createSession(db, "u1", new Date()));
  mocks.mail.length = 0;
  mocks.mailFails = false;
});
afterEach(() => vi.useRealTimers());

let client = 0;
/** A new address each time, so that the rate limit does not get in the way. */
function fetchFile(path: string, ip = `10.0.0.${++client}`) {
  const request = new Request(`https://tubdays.com/ical/${path}`, { headers: { "cf-connecting-ip": ip } });
  return GET(request, { params: Promise.resolve({ token: path }) });
}

async function newLink(unitId = "") {
  const state = await createLink({}, form({ slug: "acme", unit: unitId }));
  if (!state.url) throw new Error(JSON.stringify(state.errors));
  return new URL(state.url).pathname.replace("/ical/", "");
}

const unfolded = async (path: string) => (await (await fetchFile(path)).text()).replace(/\r\n /g, "");

/** UIDs without their domain, in file order. */
const uids = (text: string) => [...text.matchAll(/^UID:(.+)@tubdays\.com\r$/gm)].map((match) => match[1]);

describe("secret export links", () => {
  beforeEach(async () => {
    const rows = [
      reservation("confirmed", "2027-06-12", "2027-06-13"),
      reservation("completed", "2027-05-20", "2027-05-21", { status: "completed" }),
      reservation("request", "2027-06-15", "2027-06-16", {
        status: "request",
        unitId: "a2",
        expiresAt: NOW.getTime() + 3600_000,
      }),
      reservation("expired", "2027-06-17", "2027-06-18", { status: "request", expiresAt: NOW.getTime() }),
      reservation("unverified", "2027-06-19", "2027-06-20", {
        status: "unverified",
        unitId: null,
        expiresAt: NOW.getTime() + 3600_000,
      }),
      reservation("declined", "2027-06-21", "2027-06-22", { status: "declined" }),
      reservation("long-ago", "2027-04-01", "2027-04-02", { status: "completed" }),
      reservation("foreign", "2027-06-12", "2027-06-13", { companyId: "other", unitId: "o1" }),
    ];
    // One at a time: D1 allows only 100 bound values in a statement.
    for (const item of rows) await db.insert(booking).values(item);
    await db.insert(block).values([
      { id: "closed", unitId: "a2", start: at("2027-06-25"), end: at("2027-06-26"), note: "Jüri isiklik" },
      { id: "foreign-block", unitId: "o1", start: at("2027-06-25"), end: at("2027-06-26") },
    ]);
    // A busy time of the company's own calendar is not sent back to it.
    await busy(at("2027-06-28"), at("2027-06-29"));
  });

  it("lists bookings, requests and blocks without anything about a customer", async () => {
    const path = await newLink();
    const response = await fetchFile(path);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("private, no-store");

    const text = (await response.text()).replace(/\r\n /g, "");
    expect(uids(text)).toEqual(["booking-completed", "booking-confirmed", "booking-request", "block-closed"]);
    expect(text).toContain("SUMMARY:Suur tünn: Broneering\r\n");
    expect(text).toContain("SUMMARY:Väike tünn: Broneeringusoov (kinnitamata)\r\n");
    expect(text.match(/STATUS:TENTATIVE/g)).toHaveLength(1);
    expect(text).toContain("/minu/acme/broneeringud");
    for (const secret of ["Kati", "kati@", "5555", "Salajane", "Värav", "Jüri"]) expect(text).not.toContain(secret);
    expect(await db.select().from(calendarExport)).toMatchObject([{ lastFetchedAt: NOW.toISOString() }]);
  });

  it("stores only the hash of the token", async () => {
    const path = await newLink();
    const [stored] = await db.select().from(calendarExport);
    expect(path).toMatch(/^[A-Za-z0-9_-]{43}\.ics$/);
    expect(JSON.stringify(stored)).not.toContain(path.slice(0, -4));
  });

  it("limits a unit's link to that unit", async () => {
    expect(uids(await unfolded(await newLink("a2")))).toEqual(["booking-request", "block-closed"]);
  });

  it("adds no busy time when imported again", async () => {
    const text = await (await fetchFile(await newLink())).text();
    const parsed = parseBusyIntervals(text, { from: Date.UTC(2027, 0), to: Date.UTC(2028, 0) });
    expect(parsed).toEqual({ ok: true, intervals: [], warnings: [] });
  });

  it("drops a cancelled booking on the next fetch", async () => {
    const path = await newLink();
    await db.update(booking).set({ status: "cancelled_by_customer" }).where(eq(booking.id, "confirmed"));
    expect(uids(await unfolded(path))).not.toContain("booking-confirmed");
  });

  it("shows the Tallinn hours of a booking over 2027-10-31", async () => {
    await db.insert(booking).values(reservation("autumn", "2027-10-30", "2027-11-01"));
    const text = await unfolded(await newLink());
    expect(text).toContain("DTSTART:20271030T090000Z\r\nDTEND:20271101T100000Z");
    expect(toLocal(asInstant(Date.UTC(2027, 10, 1, 10))).time).toBe("12:00");
  });

  it("answers 404 for a replaced or removed link and leaves the other scopes working", async () => {
    const first = await newLink();
    const tub = await newLink("a1");
    const second = await newLink();
    expect((await fetchFile(first)).status).toBe(404);
    expect((await fetchFile(second)).status).toBe(200);
    expect((await fetchFile(tub)).status).toBe(200);

    const stored = await db.select().from(calendarExport);
    const whole = stored.find((link) => link.unitId === null)!;
    expect(await removeLink({}, form({ slug: "acme", link: whole.id }))).toEqual({ saved: true });
    expect((await fetchFile(second)).status).toBe(404);
    expect((await fetchFile(tub)).status).toBe(200);
  });

  it("answers 404 for an unknown or malformed address", async () => {
    const path = await newLink();
    for (const wrong of [`${"a".repeat(43)}.ics`, path.slice(0, -4), "x.ics", `${path}.ics`]) {
      expect((await fetchFile(wrong)).status).toBe(404);
    }
  });

  it("stops working when the company's claim is undone", async () => {
    const path = await newLink();
    await db.update(company).set({ status: "unclaimed" }).where(eq(company.id, "acme"));
    expect((await fetchFile(path)).status).toBe(404);
  });

  it("limits how often one address may ask", async () => {
    const statuses = [];
    for (let i = 0; i < 31; i++) statuses.push((await fetchFile("x.ics", "203.0.113.7")).status);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("access", () => {
  const page = async (slug: string) => renderToStaticMarkup(await ExportPage({ params: Promise.resolve({ slug }) }));

  it("shows the company and its units, never a token", async () => {
    const path = await newLink("a1");
    const html = await page("acme");
    expect(html).toContain("Kogu ettevõte");
    expect(html).toContain("Puuküttega tünn: Väike tünn");
    expect(html).toContain("Link loodud 01.06.2027");
    expect(html).not.toContain(path.slice(0, -4));
    expect(html).not.toContain("Võõras");
  });

  it("refuses another company's page and writes", async () => {
    await expect(page("other")).rejects.toThrow("NOT_FOUND");
    await expect(createLink({}, form({ slug: "other", unit: "" }))).rejects.toThrow("NOT_FOUND");
    expect((await createLink({}, form({ slug: "acme", unit: "o1" }))).errors).toBeDefined();
    expect(await db.select().from(calendarExport)).toEqual([]);
  });

  it("cannot remove another company's link", async () => {
    await db.insert(calendarExport).values({ id: "theirs", companyId: "other", tokenHash: "h", createdAt: "2027-01-01" });
    expect((await removeLink({}, form({ slug: "acme", link: "theirs" }))).errors).toBeDefined();
    expect(await db.select().from(calendarExport)).toHaveLength(1);
  });

  it("asks for a login", async () => {
    mocks.cookies.clear();
    await expect(page("acme")).rejects.toThrow("REDIRECT");
    await expect(createLink({}, form({ slug: "acme", unit: "" }))).rejects.toThrow("REDIRECT");
  });

  it("writes nothing before the terms are accepted", async () => {
    await db.update(companyUser).set({ termsVersion: null, termsAcceptedAt: null });
    expect((await createLink({}, form({ slug: "acme", unit: "" }))).errors).toBeDefined();
    await expect(page("acme")).rejects.toThrow("REDIRECT /minu/acme");
    expect(await db.select().from(calendarExport)).toEqual([]);
  });
});

describe("conflicts", () => {
  const run = () => flagConflicts({ env: { ...env, ENVIRONMENT: "production" } as Cloudflare.Env, now: new Date() });
  const flagged = async () => (await db.select().from(bookingConflict)).map((found) => found.bookingId);
  const dashboard = async () =>
    renderToStaticMarkup(await DashboardPage({ params: Promise.resolve({ slug: "acme" }) }));
  const HEADING = "Broneering kattub sinu kalendriga";

  beforeEach(async () => {
    await db.insert(booking).values(reservation("b1", "2027-06-12", "2027-06-13"));
  });

  it("runs right after the calendar sync", () => {
    expect(FREQUENT_JOBS.map((job) => job.name)).toEqual(["calendar-sync", "booking-conflicts"]);
  });

  it("flags a clash, emails it once and changes neither", async () => {
    await busy(at("2027-06-12", "15:00"), at("2027-06-12", "18:00"));
    const before = [await db.select().from(booking), await db.select().from(busyInterval)];
    await run();
    await run();

    expect(await flagged()).toEqual(["b1"]);
    expect(mocks.mail).toHaveLength(1);
    expect(mocks.mail[0]).toMatchObject({ to: "mari@example.com", tag: "booking-conflict" });
    expect(mocks.mail[0].text).toContain("Suur tünn, 12.06.2027–13.06.2027");
    expect(mocks.mail[0].text).toContain("https://tubdays.com/minu/acme");
    expect(mocks.mail[0].text).not.toContain("Kati");
    expect([await db.select().from(booking), await db.select().from(busyInterval)]).toEqual(before);
    expect(mocks.mail[0].text).toContain("„Suur tünn“: 12.06.2027 kell 15:00–18:00");
    const html = await dashboard();
    expect(html).toContain(HEADING);
    expect(html).toContain("„Suur tünn“: 12.06.2027 kell 15:00–18:00");
  });

  it("ignores an event that only touches the rental", async () => {
    await busy(at("2027-06-11"), at("2027-06-12"));
    await busy(at("2027-06-13"), at("2027-06-14"));
    await run();
    expect(await flagged()).toEqual([]);
    expect(mocks.mail).toEqual([]);
    expect(await dashboard()).not.toContain(HEADING);
  });

  it("looks only at confirmed bookings and their own unit's calendar", async () => {
    for (const item of [
      reservation("elsewhere", "2027-07-01", "2027-07-02", { unitId: "a2" }),
      reservation("asked", "2027-07-03", "2027-07-04", { status: "request", expiresAt: NOW.getTime() + 3600_000 }),
      reservation("past", "2027-05-01", "2027-05-02"),
    ]) {
      await db.insert(booking).values(item);
    }
    await busy(at("2027-05-01"), at("2027-05-02"));
    await busy(at("2027-07-01"), at("2027-07-04"));
    await run();
    expect(await flagged()).toEqual([]);
  });

  it("stops flagging when the event is gone, without emailing again if it returns", async () => {
    await busy(at("2027-06-12", "15:00"), at("2027-06-12", "18:00"));
    await run();
    await db.delete(busyInterval);
    await run();
    expect(await dashboard()).not.toContain(HEADING);
    await busy(at("2027-06-12", "15:00"), at("2027-06-12", "18:00"));
    await run();
    expect(await dashboard()).toContain(HEADING);
    expect(mocks.mail).toHaveLength(1);
  });

  it("tries a failed email again", async () => {
    await busy(at("2027-06-12", "15:00"), at("2027-06-12", "18:00"));
    mocks.mailFails = true;
    await run();
    expect(await db.select().from(bookingConflict)).toMatchObject([{ bookingId: "b1", emailedAt: null }]);
    mocks.mailFails = false;
    await run();
    await run();
    expect(mocks.mail).toHaveLength(1);
  });

  it("does not flag or email a dismissed clash again", async () => {
    await busy(at("2027-06-12", "15:00"), at("2027-06-12", "18:00"));
    await run();
    expect(await dismissBookingClash({}, form({ slug: "acme", booking: "b1" }))).toEqual({ saved: true });
    await run();
    expect(mocks.mail).toHaveLength(1);
    expect(await dashboard()).not.toContain(HEADING);
  });

  it("cannot dismiss another company's clash", async () => {
    await db.insert(booking).values(reservation("theirs", "2027-06-12", "2027-06-13", { companyId: "other", unitId: "o1" }));
    await db.insert(bookingConflict).values({ bookingId: "theirs", detectedAt: NOW.toISOString() });
    expect((await dismissBookingClash({}, form({ slug: "acme", booking: "theirs" }))).errors).toBeDefined();
    expect(await db.select().from(bookingConflict)).toMatchObject([{ dismissedAt: null }]);
  });
});
