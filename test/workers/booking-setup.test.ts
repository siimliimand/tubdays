/** Scenarios of the booking-setup spec and the changed availability-display ones. All companies are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as settingsActions from "@/app/minu/[slug]/broneerimine/actions";
import SettingsPage from "@/app/minu/[slug]/broneerimine/page";
import * as blockActions from "@/app/minu/[slug]/kalender/actions";
import BlocksPage from "@/app/minu/[slug]/kalender/page";
import * as calendarActions from "@/app/minu/[slug]/kalendrid/actions";
import CalendarsPage from "@/app/minu/[slug]/kalendrid/page";
import DashboardPage from "@/app/minu/[slug]/page";
import { AvailabilitySection } from "@/components/calendar/AvailabilitySection";
import { SESSION_COOKIE } from "@/lib/account/session";
import { TERMS_VERSION } from "@/lib/account/terms";
import { createSession } from "@/lib/account/users";
import { saveBookingPilot } from "@/lib/booking-setup/admin-actions";
import { bookingReady } from "@/lib/booking-setup/ready";
import { availabilityBySlug, withAvailabilityKnown } from "@/lib/calendar/queries";
import {
  accountUser,
  block,
  bookingSettings,
  calendarFeed,
  company,
  companyUser,
  deliveryRule,
  product,
  productBuffer,
  productRate,
  unit,
} from "@/lib/db/schema";
import { rankCompanies } from "@/lib/directory/rank";
import { readCompanies } from "@/lib/directory/read";
import { localDate } from "@/lib/pricing";
import { DAILY_JOBS, runDailyJobs } from "../../worker/jobs";
import { db, form, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({ cookies: new Map<string, string>(), token: null as string | null }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(mocks.token ? { "cf-access-jwt-assertion": mocks.token } : {}),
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
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), refresh: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => {} }));
// "good" stands for a token that Access signed; anything else goes to the real check.
vi.mock("@/lib/access", async (original) => {
  const real = await original<typeof import("@/lib/access")>();
  return {
    verifyAccessJwt: async (...[token, config]: Parameters<typeof real.verifyAccessJwt>) =>
      token === "good" ? { email: "owner@example.com" } : real.verifyAccessJwt(token, config),
  };
});

const NOW = new Date("2027-04-10T09:00:00Z");
const JUNE_12 = { from: localDate("2027-06-12"), to: localDate("2027-06-12") };

beforeAll(migrate);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  await reset();
  await db.delete(accountUser);
  await db.insert(company).values([
    row("acme", { name: "Acme", status: "claimed" }),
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
  for (const slug of ["acme", "other"]) {
    await db.insert(product).values({ id: `${slug}-p`, companyId: slug, type: "wood_tub", name: "Tünn" });
  }
  await db.insert(productRate).values({ productId: "acme-p", weekday: 8000, confirmedAt: "2027-04-01" });
  await db.insert(deliveryRule).values({ companyId: "acme", selfPickup: true });
  mocks.cookies.clear();
  mocks.cookies.set(SESSION_COOKIE, await createSession(db, "u1", new Date()));
  mocks.token = null;
});
afterEach(() => vi.useRealTimers());

const params = (slug = "acme") => ({ params: Promise.resolve({ slug }) });
const texts = { deliveryFrom: "16:00", deliveryTo: "18:00", pickupBy: "12:00", rentalTerms: "T", cancellationPolicy: "C" };
const addUnit = (name = "Tünn 1") => settingsActions.saveCompanyUnits({}, form({ slug: "acme", "new.acme-p": name }));
const units = () => db.select().from(unit).orderBy(unit.sortOrder);
const blocks = () => db.select().from(block).orderBy(block.start);
const block12 = async (unitId: string, from = "2027-06-12", to = from) =>
  blockActions.blockDays({}, form({ slug: "acme", unit: unitId, from, to }));
const admit = () => db.insert(bookingSettings).values({ companyId: "acme", allowed: true, updatedAt: "x" });
const switchOn = () => settingsActions.switchBooking({}, form({ slug: "acme", enabled: "on" }));
/** Admitted, set up and switched on, with one unit. */
async function booking() {
  await admit();
  await addUnit();
  expect(await settingsActions.saveBookingSettings({}, form({ slug: "acme", ...texts }))).toEqual({ saved: true });
  expect(await switchOn()).toEqual({ saved: true });
  return (await units())[0].id;
}
const availability = async (slug = "acme") => (await availabilityBySlug(db, JUNE_12, new Date())).get(slug) ?? "unknown";

const feed = (id: string, extra: Partial<typeof calendarFeed.$inferInsert> = {}) =>
  db.insert(calendarFeed).values({
    id,
    companyId: "acme",
    label: id,
    urlHost: "calendar.example.com",
    urlEncrypted: "v1.AAAA.AAAA",
    lastSuccessAt: NOW.toISOString(),
    windowFrom: "2027-04-10",
    windowUntil: "2028-04-09",
    createdAt: NOW.toISOString(),
    ...extra,
  });

describe("units and blocks", () => {
  it("adds, renames and deactivates units and sets buffers", async () => {
    expect(await addUnit()).toEqual({ saved: true });
    await addUnit("Tünn 2");
    const [first, second] = await units();
    expect([first.sortOrder, second.sortOrder]).toEqual([1, 2]);
    const fields = { slug: "acme", [`unit.${first.id}.name`]: "Suur", "before.acme-p": "3", "after.acme-p": "24" };
    expect(await settingsActions.saveCompanyUnits({}, form(fields))).toEqual({ saved: true });
    expect((await units())[0]).toMatchObject({ name: "Suur", active: false });
    expect(await db.select().from(productBuffer)).toEqual([{ productId: "acme-p", beforeHours: 3, afterHours: 24 }]);
  });

  it("blocks a weekend for one unit and not the other", async () => {
    await addUnit();
    await addUnit("Tünn 2");
    const [first] = await units();
    expect(await block12(first.id, "2027-06-12", "2027-06-13")).toEqual({ saved: true });
    const page = async (id: string) =>
      renderToStaticMarkup(
        await BlocksPage({ ...params(), searchParams: Promise.resolve({ unit: id, month: "2027-06" }) }),
      );
    const [one, two] = [await page(first.id), await page((await units())[1].id)];
    expect(one).toContain("12.06.2027: Blokeeritud");
    expect(one).toContain("13.06.2027: Blokeeritud");
    expect(one).toContain("14.06.2027: Vaba");
    expect(one).toContain("12.06.2027 – 13.06.2027");
    expect(two).toContain("12.06.2027: Vaba");
  });

  it("blocks the whole 25-hour day when summer time ends", async () => {
    await addUnit();
    await block12((await units())[0].id, "2027-10-31");
    const [stored] = await blocks();
    expect([new Date(stored.start).toISOString(), new Date(stored.end).toISOString()]).toEqual([
      "2027-10-30T21:00:00.000Z",
      "2027-10-31T22:00:00.000Z",
    ]);
  });

  it("frees a block", async () => {
    await addUnit();
    await block12((await units())[0].id);
    const [{ id }] = await blocks();
    expect(await blockActions.freeDays({}, form({ slug: "acme", block: id }))).toEqual({ saved: true });
    expect(await blocks()).toEqual([]);
  });

  it("keeps a note to the company, and off the public page", async () => {
    const id = await booking();
    await blockActions.blockDays({}, form({ slug: "acme", unit: id, from: "2027-04-20", note: "Mari sünnipäev" }));
    const own = await BlocksPage({ ...params(), searchParams: Promise.resolve({ month: "2027-04" }) });
    expect(renderToStaticMarkup(own)).toContain("Mari sünnipäev");
    const publicHtml = renderToStaticMarkup(await AvailabilitySection({ slug: "acme" }));
    expect(publicHtml).toContain("20.04.2027: Hõivatud");
    expect(publicHtml).toContain("21.04.2027: Vaba");
    expect(publicHtml).not.toContain("Mari");
  });

  it("purges blocks a year after they ended", async () => {
    await addUnit();
    const [{ id }] = await units();
    const ended = (iso: string) => ({ unitId: id, start: Date.parse(iso) - 1000, end: Date.parse(iso) });
    await db.insert(block).values([ended("2026-04-09T00:00:00Z"), ended("2026-04-11T00:00:00Z")]);
    const job = DAILY_JOBS.filter((entry) => entry.name === "booking-block-purge");
    await runDailyJobs(job, { env, now: NOW });
    expect((await blocks()).map((b) => new Date(b.end).toISOString())).toEqual(["2026-04-11T00:00:00.000Z"]);
  });
});

describe("access only to one's own company", () => {
  const actions = { ...settingsActions, ...blockActions };
  const submissions = (slug: string, unitId: string, blockId: string): Record<keyof typeof actions, FormData> => ({
    saveCompanyUnits: form({ slug, "new.acme-p": "X", "new.other-p": "X" }),
    saveBookingSettings: form({ slug, ...texts }),
    switchBooking: form({ slug, enabled: "off" }),
    blockDays: form({ slug, unit: unitId, from: "2027-06-12" }),
    freeDays: form({ slug, block: blockId }),
  });
  const names = Object.keys(actions) as (keyof typeof actions)[];
  const snapshot = async () => ({
    units: await units(),
    blocks: await blocks(),
    settings: await db.select().from(bookingSettings),
  });

  beforeEach(async () => {
    await db.insert(unit).values({ id: "theirs", productId: "other-p", name: "Theirs" });
    await db.insert(block).values({ id: "b", unitId: "theirs", start: Date.parse("2027-06-01"), end: Date.parse("2027-06-02") });
  });

  it.each(names)("%s refuses another company", async (name) => {
    const before = await snapshot();
    await expect(actions[name]({}, submissions("other", "theirs", "b")[name])).rejects.toThrow("NOT_FOUND");
    expect(await snapshot()).toEqual(before);
  });

  it.each(["blockDays", "freeDays"] as const)("%s does not reach another company's unit", async (name) => {
    const before = await snapshot();
    expect((await actions[name]({}, submissions("acme", "theirs", "b")[name])).errors?.form).toBeDefined();
    expect(await snapshot()).toEqual(before);
  });

  it("saveCompanyUnits leaves another company's products and units alone", async () => {
    const fields = { slug: "acme", "new.other-p": "X", "unit.theirs.name": "Mine", "before.other-p": "5" };
    await settingsActions.saveCompanyUnits({}, form(fields));
    expect(await units()).toMatchObject([{ id: "theirs", name: "Theirs", active: true }]);
    expect(await db.select().from(productBuffer)).toEqual([]);
  });

  it.each(names)("%s refuses a visitor who is not logged in", async (name) => {
    mocks.cookies.clear();
    const before = await snapshot();
    await expect(actions[name]({}, submissions("acme", "theirs", "b")[name])).rejects.toThrow("REDIRECT /sisene");
    expect(await snapshot()).toEqual(before);
  });

  it.each(names)("%s waits for the company terms", async (name) => {
    await db.update(companyUser).set({ termsVersion: null, termsAcceptedAt: null });
    const before = await snapshot();
    expect((await actions[name]({}, submissions("acme", "theirs", "b")[name])).errors?.form).toBeDefined();
    expect(await snapshot()).toEqual(before);
  });

  it("sends the pages back to the dashboard before the terms are accepted", async () => {
    await db.update(companyUser).set({ termsVersion: null, termsAcceptedAt: null });
    await expect(SettingsPage(params())).rejects.toThrow("REDIRECT /minu/acme");
    await expect(BlocksPage({ ...params(), searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT /minu/acme");
  });
});

describe("settings, readiness and switch", () => {
  const dashboard = async () => renderToStaticMarkup(await DashboardPage(params()));
  const settings = async () => (await db.select().from(bookingSettings))[0];

  it("shows a new company the templates, a unit to save and what is missing", async () => {
    const html = renderToStaticMarkup(await SettingsPage(params()));
    expect(html).toContain('name="new.acme-p"');
    expect(html).toContain('value="Tünn"');
    expect(html).toContain("Rentnik tagab");
    expect(html).toContain("Salvestage renditingimused");
    expect(html).not.toContain("Lülita broneerimine sisse</button>");
    expect(await dashboard()).toContain("Lisage vähemalt üks tünn");
    expect(await units()).toEqual([]);
  });

  it("refuses times in the wrong order and saves nothing", async () => {
    const fields = { slug: "acme", ...texts, deliveryTo: "15:00" };
    const result = await settingsActions.saveBookingSettings({}, form(fields));
    expect(result.errors?.deliveryTo).toContain("enne algust");
    expect(await db.select().from(bookingSettings)).toEqual([]);
  });

  it("cannot be turned on by a ready company that is not admitted", async () => {
    await addUnit();
    await settingsActions.saveBookingSettings({}, form({ slug: "acme", ...texts }));
    expect((await bookingReady(db, "acme", NOW)).missing).toEqual(["allowed"]);
    expect((await switchOn()).errors?.form).toBeDefined();
    expect((await settings()).enabled).toBe(false);
  });

  it("is turned on by an admitted ready company, and off again", async () => {
    await booking();
    expect(await bookingReady(db, "acme", NOW)).toEqual({ missing: [], enabled: true, on: true });
    expect(await dashboard()).toContain("Veebis broneerimine on sees");
    await settingsActions.switchBooking({}, form({ slug: "acme", enabled: "off" }));
    expect((await settings()).enabled).toBe(false);
  });

  it("behaves as off when the rates go stale, and the dashboard says why", async () => {
    await booking();
    vi.setSystemTime(new Date("2027-10-15T09:00:00Z"));
    mocks.cookies.set(SESSION_COOKIE, await createSession(db, "u1", new Date()));
    expect((await bookingReady(db, "acme", new Date())).on).toBe(false);
    const html = await dashboard();
    expect(html).toContain("Veebis broneerimine on väljas");
    expect(html).toContain("päevahinnad");
  });

  it("cannot be turned on while a calendar has no unit", async () => {
    await admit();
    await addUnit();
    await addUnit("Tünn 2");
    await settingsActions.saveBookingSettings({}, form({ slug: "acme", ...texts }));
    await feed("f");
    expect((await switchOn()).errors?.form).toBeDefined();
    expect((await bookingReady(db, "acme", NOW)).missing).toEqual(["calendars"]);
  });
});

describe("unit choice on the calendar links page", () => {
  const save = (unitId: string) =>
    calendarActions.saveCalendar({}, form({ slug: "acme", feed: "f", label: "f", unitId }));
  const stored = async () => (await db.select().from(calendarFeed))[0].unitId;

  it("assigns the only calendar to the only unit by itself", async () => {
    await feed("f");
    expect(await availability()).toBe("free");
    await addUnit();
    expect(await stored()).toBe((await units())[0].id);
    expect(await availability()).toBe("free");
  });

  it("leaves a choice between two tubs to the company", async () => {
    await feed("f");
    await feed("g");
    await addUnit();
    expect(await stored()).toBeNull();
    expect(renderToStaticMarkup(await CalendarsPage(params()))).toContain("pole tünniga seotud");
  });

  it("saves the chosen unit", async () => {
    await feed("f", { urlEncrypted: "v1.AAAA.AAAA" });
    await db.insert(unit).values({ id: "mine", productId: "acme-p", name: "Minu tünn" });
    expect(await save("mine")).toEqual({ saved: true });
    expect(await stored()).toBe("mine");
    expect(renderToStaticMarkup(await CalendarsPage(params()))).toContain("Minu tünn");
    expect(await save("")).toEqual({ saved: true });
    expect(await stored()).toBeNull();
  });

  it("refuses another company's unit", async () => {
    await feed("f");
    await db.insert(unit).values({ id: "theirs", productId: "other-p", name: "Theirs" });
    expect((await save("theirs")).errors?.form).toBeDefined();
    expect(await stored()).toBeNull();
  });
});

describe("availability of a company with units", () => {
  it("is booked from a block without any calendar while booking is on", async () => {
    const id = await booking();
    expect(await availability()).toBe("free");
    await block12(id);
    expect(await availability()).toBe("booked");
  });

  it("is unknown while booking is off and the unit has no calendar", async () => {
    await addUnit();
    expect(await availability()).toBe("unknown");
    await block12((await units())[0].id);
    expect(await availability()).toBe("unknown");
  });

  it("counts a block on a unit with a calendar while booking is off", async () => {
    await feed("f");
    await addUnit();
    await block12((await units())[0].id);
    expect(await availability()).toBe("booked");
  });
});

describe("no ranking advantage", () => {
  const order = async () =>
    rankCompanies(await withAvailabilityKnown(db, await readCompanies(db), new Date())).map((r) => [
      r.company.slug,
      r.company.availabilityKnown,
    ]);

  it("keeps the order when one company admits and turns booking on", async () => {
    const before = await order();
    await booking();
    expect(await order()).toEqual(before);
  });
});

describe("the admin's pilot switch", () => {
  const send = (fields: Record<string, string>) => saveBookingPilot({}, form(fields));
  const allowed = async () => (await db.select().from(bookingSettings))[0]?.allowed;

  it.each([null, "forged.token.value"])("does nothing with the token %j", async (token) => {
    mocks.token = token;
    await expect(send({ id: "acme", allowed: "on" })).rejects.toThrow("NOT_FOUND");
    expect(await db.select().from(bookingSettings)).toEqual([]);
  });

  it("admits and removes a company", async () => {
    mocks.token = "good";
    expect(await send({ id: "acme", allowed: "on" })).toEqual({ saved: true });
    expect(await allowed()).toBe(true);
    await send({ id: "acme" });
    expect(await allowed()).toBe(false);
  });

  it("says when the company is missing", async () => {
    mocks.token = "good";
    expect((await send({ id: "nobody", allowed: "on" })).errors?.form).toBeDefined();
  });

  it("turns booking off when the company is removed from the pilot", async () => {
    await booking();
    mocks.token = "good";
    await send({ id: "acme" });
    expect(await bookingReady(db, "acme", NOW)).toMatchObject({ enabled: true, on: false });
    expect((await db.select().from(company).where(eq(company.id, "acme")))[0].status).toBe("claimed");
  });
});
