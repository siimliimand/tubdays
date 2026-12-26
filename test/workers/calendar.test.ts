/** Scenarios of the calendar-feeds and availability-display specs. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/minu/[slug]/kalendrid/actions";
import CalendarsPage from "@/app/minu/[slug]/kalendrid/page";
import { AvailabilitySection } from "@/components/calendar/AvailabilitySection";
import { SESSION_COOKIE } from "@/lib/account/session";
import { TERMS_VERSION } from "@/lib/account/terms";
import { createSession } from "@/lib/account/users";
import { decryptFeedUrl, importFeedKey } from "@/lib/calendar/crypto";
import { adoptionReport, availabilityBySlug, withAvailabilityKnown } from "@/lib/calendar/queries";
import { syncFeeds, WORK_BUDGET_MS } from "@/lib/calendar/sync";
import { MAX_FEEDS } from "@/lib/calendar/types";
import { accountUser, busyInterval, calendarFeed, company, companyUser } from "@/lib/db/schema";
import { readCompanies } from "@/lib/directory/read";
import { localDate } from "@/lib/pricing";
import { FREQUENT_CRON, FREQUENT_JOBS, jobsFor, runDailyJobs, DAILY_JOBS } from "../../worker/jobs";
import { db, form, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({ cookies: new Map<string, string>(), revalidateTag: vi.fn() }));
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
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag }));
vi.mock("next/server", () => ({ connection: async () => {} }));

/** What each calendar server answers, by the secret part of the link. */
const server = new Map<string, () => Response | Promise<Response>>();
const requests: { url: string; headers: Record<string, string> }[] = [];
const link = (name: string) => `https://calendar.example.com/private-${name}/basic.ics`;

const event = (from: string, to: string, summary = "Broneering Mari") =>
  [
    "BEGIN:VEVENT",
    `UID:${from}-${summary}`,
    `DTSTART;VALUE=DATE:${from}`,
    `DTEND;VALUE=DATE:${to}`,
    `SUMMARY:${summary}`,
    "END:VEVENT",
  ].join("\r\n");
const ics = (...events: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", ...events, "END:VCALENDAR"].join("\r\n");
const calendar = (name: string, ...events: string[]) =>
  server.set(link(name), () => new Response(ics(...events), { headers: { etag: `"${name}"` } }));
/** Busy on 20 April. */
const booked = event("20270420", "20270421");

const NOW = new Date("2027-04-10T09:00:00Z");
const APRIL_20 = { from: localDate("2027-04-20"), to: localDate("2027-04-20") };

beforeAll(migrate);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    requests.push({ url, headers: init.headers as Record<string, string> });
    const answer = server.get(url);
    if (!answer) throw new TypeError(`no server at ${url}`);
    return answer();
  });
  server.clear();
  requests.length = 0;
  await reset();
  await db.delete(accountUser);
  await db.insert(company).values([
    row("acme", { name: "Acme", status: "claimed" }),
    row("other", { name: "Other", status: "claimed" }),
    row("free", { name: "Unclaimed" }),
  ]);
  await db.insert(accountUser).values({ id: "u1", email: "mari@example.com", createdAt: "2027-01-01" });
  await db.insert(companyUser).values({
    companyId: "acme",
    userId: "u1",
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: "2027-01-01",
    createdAt: "2027-01-01",
  });
  mocks.cookies.clear();
  mocks.cookies.set(SESSION_COOKIE, await createSession(db, "u1", new Date()));
  mocks.revalidateTag.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const feeds = () => db.select().from(calendarFeed).orderBy(calendarFeed.label);
const busy = () => db.select().from(busyInterval);
const fields = (extra: Record<string, string> = {}) => form({ slug: "acme", label: "Tünn", url: link("a"), ...extra });
const add = (extra: Record<string, string> = {}) => actions.addCalendar({}, fields(extra));
const sync = (now = new Date(), options: Parameters<typeof syncFeeds>[1] = {}) => syncFeeds({ env, now }, options);
const availability = async (slug = "acme", now = new Date()) =>
  (await availabilityBySlug(db, APRIL_20, now)).get(slug) ?? "unknown";

/** A feed of another company, added directly. */
async function otherFeed(name: string, companyId = "other") {
  const { encryptFeedUrl } = await import("@/lib/calendar/crypto");
  const key = await importFeedKey((env as { FEED_KEY?: string }).FEED_KEY);
  await db.insert(calendarFeed).values({
    id: name,
    companyId,
    label: name,
    urlHost: "calendar.example.com",
    urlEncrypted: await encryptFeedUrl(key, link(name)),
    createdAt: NOW.toISOString(),
  });
}

describe("managing links", () => {
  it("reads a new link at once", async () => {
    calendar("a", booked);
    expect(await add()).toEqual({ saved: true });
    expect(mocks.revalidateTag).toHaveBeenCalledWith("directory", { expire: 0 });
    expect(await feeds()).toMatchObject([
      { companyId: "acme", errorCode: null, hasWarnings: false, lastSuccessAt: NOW.toISOString() },
    ]);
    expect(await busy()).toHaveLength(1);
    expect(await availability()).toBe("booked");
  });

  it("does not save a web page, and says why", async () => {
    server.set(link("a"), () => new Response("<!doctype html><title>Sign in</title>"));
    const result = await add();
    expect(result.errors?.url).toContain("ei ole kalender");
    expect(await feeds()).toEqual([]);
  });

  it("refuses an eleventh link", async () => {
    calendar("a");
    for (let i = 0; i < MAX_FEEDS; i++) expect(await add({ label: `T${i}` })).toEqual({ saved: true });
    expect((await add()).errors?.form).toContain("kuni 10");
    expect(await feeds()).toHaveLength(MAX_FEEDS);
  });

  it("stores the link encrypted, without titles, and never shows it again", async () => {
    calendar("a", booked);
    await add();
    const [feed] = await feeds();
    const stored = JSON.stringify([feed, await busy()]);
    expect(stored).not.toContain("private-a");
    expect(stored).not.toContain("Mari");
    const key = await importFeedKey((env as { FEED_KEY?: string }).FEED_KEY);
    expect(await decryptFeedUrl(key, feed.urlEncrypted)).toBe(link("a"));
    const html = renderToStaticMarkup(await CalendarsPage({ params: Promise.resolve({ slug: "acme" }) }));
    expect(html).toContain("calendar.example.com");
    expect(html).not.toContain("private-a");
  });

  it("edits settings and keeps the link when the field is empty", async () => {
    calendar("a", booked, event("20270422", "20270423", "hooldus"));
    await add();
    const [{ id }] = await feeds();
    const result = await actions.saveCalendar({}, fields({ feed: id, url: "", label: "Uus", exclude: "broneering" }));
    expect(result).toEqual({ saved: true });
    expect(await feeds()).toMatchObject([{ label: "Uus", excludeKeywords: ["broneering"], version: 1 }]);
    expect(await availability()).toBe("free");
    expect(await busy()).toHaveLength(1);
  });

  it("says nothing after a filter change until the calendar can be read again", async () => {
    calendar("a", booked);
    await add();
    const [{ id }] = await feeds();
    server.clear();
    expect(await actions.saveCalendar({}, fields({ feed: id, url: "", allDayOnly: "on" }))).toEqual({ saved: true });
    expect(await feeds()).toMatchObject([{ lastSuccessAt: null, errorCode: "NETWORK" }]);
    expect(await availability()).toBe("unknown");
  });

  it("keeps the old link when the new one cannot be read", async () => {
    calendar("a", booked);
    await add();
    const before = await feeds();
    const result = await actions.saveCalendar({}, fields({ feed: before[0].id, url: link("gone") }));
    expect(result.errors?.url).toBeDefined();
    expect(await feeds()).toEqual(before);
  });

  it("deletes the link and busy times of a removed calendar", async () => {
    calendar("a", booked);
    await add();
    const [{ id }] = await feeds();
    expect(await actions.removeCalendar({}, form({ slug: "acme", feed: id }))).toEqual({ saved: true });
    expect(await feeds()).toEqual([]);
    expect(await busy()).toEqual([]);
  });
});

describe("access", () => {
  const submissions = (slug: string, feed: string): Record<keyof typeof actions, FormData> => ({
    addCalendar: form({ slug, label: "X", url: link("a") }),
    saveCalendar: form({ slug, feed, label: "X" }),
    removeCalendar: form({ slug, feed }),
  });
  const names = Object.keys(actions) as (keyof typeof actions)[];

  beforeEach(async () => {
    calendar("a");
    calendar("theirs");
    await otherFeed("theirs");
  });

  it.each(names)("%s refuses another company", async (name) => {
    const before = await feeds();
    await expect(actions[name]({}, submissions("other", "theirs")[name])).rejects.toThrow("NOT_FOUND");
    expect(await feeds()).toEqual(before);
  });

  it.each(["saveCalendar", "removeCalendar"] as const)("%s does not reach another company's feed", async (name) => {
    const before = await feeds();
    expect((await actions[name]({}, submissions("acme", "theirs")[name])).errors?.form).toBeDefined();
    expect(await feeds()).toEqual(before);
  });

  it.each(names)("%s refuses a visitor who is not logged in", async (name) => {
    mocks.cookies.clear();
    await expect(actions[name]({}, submissions("acme", "theirs")[name])).rejects.toThrow("REDIRECT /sisene");
    expect(await feeds()).toHaveLength(1);
  });

  it.each(names)("%s waits for the company terms", async (name) => {
    await db.update(companyUser).set({ termsVersion: null, termsAcceptedAt: null });
    expect((await actions[name]({}, submissions("acme", "theirs")[name])).errors?.form).toBeDefined();
    expect(await feeds()).toHaveLength(1);
  });

  it("sends the page back to the dashboard before the terms are accepted", async () => {
    await db.update(companyUser).set({ termsVersion: null, termsAcceptedAt: null });
    await expect(CalendarsPage({ params: Promise.resolve({ slug: "acme" }) })).rejects.toThrow("REDIRECT /minu/acme");
  });
});

describe("scheduled sync", () => {
  it("runs from the 15-minute cron only", () => {
    expect(jobsFor(FREQUENT_CRON)).toBe(FREQUENT_JOBS);
    expect(jobsFor("0 1 * * *")).toBe(DAILY_JOBS);
  });

  it("updates the other feeds when one fails, and keeps the failed one's times", async () => {
    for (const name of ["a", "b", "c"]) await otherFeed(name, "acme");
    for (const name of ["a", "b", "c"]) calendar(name, booked);
    await sync();
    server.set(link("b"), () => Promise.reject(new TypeError("timed out")));
    calendar("a");
    calendar("c");
    const later = new Date("2027-04-10T09:15:00Z");
    await runDailyJobs(jobsFor(FREQUENT_CRON), { env, now: later });
    expect(await feeds()).toMatchObject([
      { errorCode: null, lastSuccessAt: later.toISOString() },
      { errorCode: "NETWORK", lastSuccessAt: NOW.toISOString(), lastAttemptAt: later.toISOString() },
      { errorCode: null, lastSuccessAt: later.toISOString() },
    ]);
    expect((await busy()).map((b) => b.feedId)).toEqual(["b"]);
  });

  it("counts 'not modified' as read and keeps the times", async () => {
    calendar("a", booked);
    await add();
    server.set(link("a"), () => new Response(null, { status: 304 }));
    const later = new Date("2027-04-10T09:15:00Z");
    await sync(later);
    expect(requests.at(-1)!.headers["If-None-Match"]).toBe('"a"');
    expect(await feeds()).toMatchObject([{ lastSuccessAt: later.toISOString(), errorCode: null }]);
    expect(await busy()).toHaveLength(1);
  });

  it("asks for the whole calendar again on a new day", async () => {
    calendar("a", booked);
    await add();
    await sync(new Date("2027-04-11T09:00:00Z"));
    expect(requests.at(-1)!.headers).toEqual({});
    expect(await feeds()).toMatchObject([{ windowFrom: "2027-04-11", windowUntil: "2028-04-10" }]);
  });

  it("reads 20 feeds, those waiting longest first", async () => {
    const names = Array.from({ length: 22 }, (_, i) => `f${String(i).padStart(2, "0")}`);
    for (const name of names) await otherFeed(name, "acme");
    for (const name of names) calendar(name);
    await sync();
    expect(requests).toHaveLength(20);
    requests.length = 0;
    await sync(new Date("2027-04-10T09:15:00Z"));
    expect(requests.slice(0, 2).map((r) => r.url)).toEqual([link("f20"), link("f21")]);
  });

  it("stops early when the work budget is used", async () => {
    for (const name of ["a", "b"]) {
      await otherFeed(name, "acme");
      calendar(name);
    }
    let time = 0;
    await sync(NOW, { clock: () => (time += WORK_BUDGET_MS) });
    expect(requests).toHaveLength(1);
  });

  it.each(["hidden", "removed", "unclaimed"] as const)("leaves a %s company alone", async (status) => {
    calendar("a", booked);
    await add();
    await db.update(company).set({ status }).where(eq(company.id, "acme"));
    requests.length = 0;
    await sync(new Date("2027-04-10T09:15:00Z"));
    expect(requests).toEqual([]);
    expect(await availability()).toBe("unknown");
    expect((await adoptionReport(db, NOW)).connected).toBe(0);
  });

  it("does not log the link", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    await otherFeed("a", "acme");
    calendar("a");
    await db.update(calendarFeed).set({ includeKeywords: "nonsense" as never });
    await sync();
    expect(logged).toHaveBeenCalled();
    expect(JSON.stringify(logged.mock.calls)).not.toContain("private-a");
  });

  it("marks a link it cannot decrypt", async () => {
    await otherFeed("a", "acme");
    await db.update(calendarFeed).set({ urlEncrypted: "v1.AAAA.AAAA" });
    await sync();
    expect(await feeds()).toMatchObject([{ errorCode: "UNREADABLE" }]);
  });
});

describe("what visitors and the admin see", () => {
  const section = async (slug: string) => renderToStaticMarkup(await AvailabilitySection({ slug }));

  it("says availability is not known without a calendar", async () => {
    const html = await section("acme");
    expect(html).toContain("Saadavus pole teada");
    expect(html).not.toContain("loeti viimati");
  });

  it("shows only that a day is booked, when it was read and to confirm", async () => {
    calendar("a", booked);
    await add();
    const html = await section("acme");
    expect(html).toContain("20.04.2027: Hõivatud");
    expect(html).toContain("21.04.2027: Vaba");
    expect(html).toContain("loeti viimati 10.04.2027 12:00");
    expect(html).toContain("Kinnita aeg");
    for (const detail of ["Mari", "Broneering", "private-a", "Tünn"]) expect(html).not.toContain(detail);
  });

  it("marks known availability for the ranking until the read is a day old", async () => {
    calendar("a", booked);
    await add();
    const known = async (now: Date) =>
      (await withAvailabilityKnown(db, await readCompanies(db), now)).filter((c) => c.availabilityKnown);
    expect((await known(NOW)).map((c) => c.slug)).toEqual(["acme"]);
    expect(await known(new Date("2027-04-11T10:00:00Z"))).toEqual([]);
  });

  it("counts claimed companies with a working calendar and lists failing feeds without links", async () => {
    expect(await adoptionReport(db, NOW)).toEqual({ claimed: 2, connected: 0, working: 0, failing: [] });
    calendar("a");
    await add();
    await otherFeed("broken");
    await sync(new Date("2027-04-10T09:15:00Z"));
    const report = await adoptionReport(db, new Date("2027-04-10T09:15:00Z"));
    expect(report).toMatchObject({ claimed: 2, connected: 2, working: 1 });
    expect(report.failing).toMatchObject([{ companyName: "Other", label: "broken", errorCode: "NETWORK" }]);
    expect(JSON.stringify(report)).not.toContain("private-");
  });
});
