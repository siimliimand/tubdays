import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as phone } from "@/app/api/companies/[slug]/phone/route";
import { POST as view } from "@/app/api/companies/[slug]/view/route";
import * as phoneRoute from "@/app/api/companies/[slug]/phone/route";
import { GET } from "@/app/go/[company]/route";
import { createDb } from "@/lib/db/client";
import { company, referralEvent } from "@/lib/db/schema";

// Events are written after the response; keep the promises so that tests can wait for them.
const pending = vi.hoisted((): Promise<unknown>[] => []);
vi.mock("cloudflare:workers", async (original) => ({
  ...(await original<typeof import("cloudflare:workers")>()),
  waitUntil: (promise: Promise<unknown>) => void pending.push(promise),
}));

const files = import.meta.glob<string>("../../migrations/*.sql", { query: "?raw", import: "default", eager: true });
const migrations = Object.entries(files)
  .sort()
  .map(([name, sql]) => ({ name, queries: sql.split("--> statement-breakpoint").map((q) => q.trim()) }));

const db = createDb(env.DB);

const PERSON = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Safari/604.1";
const CRAWLER = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const base = { lat: 59.4, lng: 24.7, createdAt: "2027-01-01T00:00:00Z", updatedAt: "2027-01-01T00:00:00Z" };
const contacts = {
  website: "https://acme.example/rent?lang=et",
  facebook: "https://facebook.com/acme",
  instagram: "https://instagram.com/acme",
  email: "info@acme.example",
  phone: "+372 5000 0001",
};

beforeAll(() => applyD1Migrations(env.DB, migrations));
beforeEach(async () => {
  await db.delete(company);
  await db.insert(company).values([
    { ...base, ...contacts, slug: "acme", name: "Acme" },
    { ...base, slug: "empty", name: "Empty" },
    { ...base, ...contacts, slug: "hidden", name: "Hidden", status: "hidden" },
    { ...base, ...contacts, slug: "removed", name: "Removed", status: "removed" },
  ]);
});
afterEach(async () => {
  pending.length = 0;
  vi.restoreAllMocks();
});

/** The stored events, without the time, once every write has finished. */
async function events() {
  await Promise.all(pending);
  const rows = await db.select().from(referralEvent);
  const [acme] = await db.select({ id: company.id }).from(company).where(eq(company.slug, "acme"));
  return rows.map(({ createdAt, companyId, ...row }) => {
    expect(createdAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(companyId).toBe(acme.id);
    return row;
  });
}

interface Options {
  method?: string;
  userAgent?: string | null;
}

function go(slug: string, query: string, { method = "GET", userAgent = PERSON }: Options = {}) {
  const headers = userAgent ? { "user-agent": userAgent } : undefined;
  return GET(new Request(`https://portal.test/go/${slug}?${query}`, { method, headers }), {
    params: Promise.resolve({ company: slug }),
  });
}

function post(handler: typeof view, slug: string, body?: string, { userAgent = PERSON }: Options = {}) {
  const headers = userAgent ? { "user-agent": userAgent } : undefined;
  return handler(new Request(`https://portal.test/api/companies/${slug}`, { method: "POST", headers, body }), {
    params: Promise.resolve({ slug }),
  });
}

const from = (page: string) => `from=${encodeURIComponent(page)}`;
const event = (type: string, page = "/rendifirma/acme") => ({ type, page, channel: "portal" });

describe("GET /go/<company>", () => {
  it("redirects to the website with utm parameters and records the click", async () => {
    const res = await go("acme", `to=website&${from("/rendifirma/acme")}`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(
      "https://acme.example/rent?lang=et&utm_source=tubdays.com&utm_medium=referral",
    );
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await events()).toEqual([event("website_click")]);
  });

  it.each([
    ["facebook", "https://facebook.com/acme?utm_source=tubdays.com&utm_medium=referral", "website_click"],
    ["instagram", "https://instagram.com/acme?utm_source=tubdays.com&utm_medium=referral", "website_click"],
    ["email", "mailto:info@acme.example", "email_click"],
  ])("redirects to %s", async (to, location, type) => {
    const res = await go("acme", `to=${to}&${from("/rendifirma/acme")}`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(location);
    expect(await events()).toEqual([event(type)]);
  });

  it.each([
    ["an unknown company", "nobody", "to=website"],
    ["a hidden company", "hidden", "to=website"],
    ["a removed company", "removed", "to=website"],
    ["an empty field", "empty", "to=website"],
    ["no target", "acme", ""],
    ["phone as a target", "acme", "to=phone"],
    ["another column as a target", "acme", "to=slug"],
  ])("answers 404 and records nothing for %s", async (_case, slug, query) => {
    const res = await go(slug, query);
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
    expect(await events()).toEqual([]);
  });

  it("does not redirect to a stored value that is not a web address", async () => {
    await db.update(company).set({ website: "javascript:alert(1)" });
    expect((await go("acme", "to=website")).status).toBe(404);
    expect(await events()).toEqual([]);
  });

  it("ignores a destination in the URL", async () => {
    const res = await go("acme", "to=website&url=https://evil.example");
    expect(res.headers.get("location")).toMatch(/^https:\/\/acme\.example\//);
    expect(res.headers.get("location")).not.toContain("evil");
  });

  it.each([
    ["a crawler", { userAgent: CRAWLER }],
    ["a request without a user agent", { userAgent: null }],
    ["HEAD", { method: "HEAD" }],
  ])("redirects %s without recording", async (_case, options) => {
    expect((await go("acme", "to=website", options)).status).toBe(302);
    expect(await events()).toEqual([]);
  });

  it.each([
    ["/otsi?asukoht=Keila&lat=59.3", "/otsi"],
    ["https://evil.example", "/"],
    ["//evil.example", "/"],
  ])("stores %s as %s", async (page, stored) => {
    await go("acme", `to=website&${from(page)}`);
    expect(await events()).toEqual([event("website_click", stored)]);
  });
});

describe("POST /api/companies/<slug>/phone", () => {
  it("returns the number and records one reveal", async () => {
    const res = await post(phone, "acme", JSON.stringify({ from: "/rendifirma/acme?x=1" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ phone: "+372 5000 0001" });
    expect(await events()).toEqual([event("phone_reveal")]);
  });

  it.each([undefined, "", "not json", "null", "7", '{"from":7}'])("accepts the body %j", async (body) => {
    expect((await post(phone, "acme", body)).status).toBe(200);
    expect(await events()).toEqual([event("phone_reveal", "/")]);
  });

  it.each(["nobody", "hidden", "removed", "empty"])("answers 404 and records nothing for %s", async (slug) => {
    const res = await post(phone, slug);
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("5000");
    expect(await events()).toEqual([]);
  });

  it("serves a crawler without recording", async () => {
    expect((await post(phone, "acme", undefined, { userAgent: CRAWLER })).status).toBe(200);
    expect(await events()).toEqual([]);
  });

  // The framework answers 405 to any method a route does not export.
  it("has no GET", () => {
    expect(Object.keys(phoneRoute)).toEqual(["POST"]);
  });
});

describe("POST /api/companies/<slug>/view", () => {
  it("records one view and answers 204", async () => {
    const res = await post(view, "acme", JSON.stringify({ from: "/rendifirma/acme" }));
    expect(res.status).toBe(204);
    expect(await events()).toEqual([event("view")]);
  });

  it.each(["nobody", "hidden", "removed"])("answers 404 and records nothing for %s", async (slug) => {
    expect((await post(view, slug)).status).toBe(404);
    expect(await events()).toEqual([]);
  });

  it("answers a crawler without recording", async () => {
    expect((await post(view, "acme", undefined, { userAgent: CRAWLER })).status).toBe(204);
    expect(await events()).toEqual([]);
  });
});

describe("when the database write fails", () => {
  beforeEach(async () => {
    await env.DB.exec(
      "CREATE TRIGGER referral_fail BEFORE INSERT ON referral_event BEGIN SELECT RAISE(ABORT, 'write failed'); END",
    );
  });
  afterEach(async () => {
    await env.DB.exec("DROP TRIGGER referral_fail");
  });

  it("still redirects, reveals and answers the view", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    expect((await go("acme", "to=website")).status).toBe(302);
    expect((await post(phone, "acme")).status).toBe(200);
    expect((await post(view, "acme")).status).toBe(204);

    expect(await events()).toEqual([]);
    expect(log).toHaveBeenCalledTimes(3);
    expect(String(log.mock.calls.flat())).not.toContain(PERSON);
  });
});
