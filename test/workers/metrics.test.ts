import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import MetricsPage from "@/app/admin/metrics/page";
import { handleMetricsRequest, type MetricsDeps } from "@/app/api/metrics/handler";
import { POST } from "@/app/api/metrics/route";
import { calendarFeed, company, dailyMetric, product, productRate } from "@/lib/db/schema";
import { snapshotCompanies } from "@/lib/metrics/snapshot";
import { addCounts } from "@/lib/metrics/store";
import { DAILY_JOBS } from "../../worker/jobs";
import { db, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({ token: null as string | null }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(mocks.token ? { "cf-access-jwt-assertion": mocks.token } : {}),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
// "good" stands for a token that Access signed; anything else goes to the real check.
vi.mock("@/lib/access", async (original) => {
  const real = await original<typeof import("@/lib/access")>();
  return {
    verifyAccessJwt: async (...[token, config]: Parameters<typeof real.verifyAccessJwt>) =>
      token === "good" ? { email: "owner@example.com" } : real.verifyAccessJwt(token, config),
  };
});

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.delete(dailyMetric);
  mocks.token = null;
});

const ORIGIN = "https://tubdays.example";
const BROWSER = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
/** 23:30 UTC on 30 June is 1 July in Estonia. */
const NOW = new Date("2027-06-30T23:30:00Z");
const SEARCH = { kind: "search", dated: true, located: true, shown: { free: 2, booked: 1, unknown: 0 } };

/** The limiter counts for the whole file, so every request without an `ip` of its own gets a new one. */
let clients = 0;

function request(body: unknown, { ip = `192.0.2.${++clients}`, origin = ORIGIN, userAgent = BROWSER } = {}) {
  return new Request(`${ORIGIN}/api/metrics`, {
    method: "POST",
    headers: { "cf-connecting-ip": ip, "user-agent": userAgent, ...(origin && { origin }) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const deps: MetricsDeps = {
  limiter: env.METRICS_RATE_LIMIT,
  record: (counts) => addCounts(db, counts, NOW),
};
const send = (...args: Parameters<typeof request>) => handleMetricsRequest(request(...args), deps);

const stored = async () =>
  (await db.select().from(dailyMetric))
    .map((r) => `${r.day} ${r.metric} ${r.dimension} ${r.count}`)
    .sort();

describe("POST /api/metrics", () => {
  it("adds a search and a click to the day in Estonia", async () => {
    for (const body of [SEARCH, SEARCH, { kind: "click", availability: "free" }]) {
      expect((await send(body)).status).toBe(204);
    }
    expect(await stored()).toEqual([
      "2027-07-01 result_click free 1",
      "2027-07-01 result_shown booked 2",
      "2027-07-01 result_shown free 4",
      "2027-07-01 search dated/located 2",
    ]);
  });

  it("works with the bindings of the Worker", async () => {
    expect((await POST(request({ kind: "click", availability: "unknown" }))).status).toBe(204);
    expect(await stored()).toEqual([expect.stringMatching(/ result_click unknown 1$/)]);
  });

  it.each(["", "https://evil.example", "null"])("refuses the origin %j", async (origin) => {
    expect((await send(SEARCH, { origin })).status).toBe(403);
    expect(await stored()).toEqual([]);
  });

  it.each([{ ...SEARCH, company: "acme" }, "not json", "", `"${"a".repeat(600)}"`])("refuses %j", async (body) => {
    expect((await send(body)).status).toBe(400);
    expect(await stored()).toEqual([]);
  });

  it("caps what one search can show", async () => {
    await send({ ...SEARCH, shown: { free: 100_000, booked: 0, unknown: 0 } });
    expect(await stored()).toContain("2027-07-01 result_shown free 200");
  });

  it("ignores crawlers", async () => {
    expect((await send(SEARCH, { userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1)" })).status).toBe(204);
    expect(await stored()).toEqual([]);
  });

  it("refuses more than 30 a minute from one client", async () => {
    const click = { kind: "click", availability: "free" };
    const statuses = [];
    for (let i = 0; i < 31; i++) statuses.push((await send(click, { ip: "198.51.100.7" })).status);
    expect(statuses).toEqual([...Array(30).fill(204), 429]);
    expect(await stored()).toEqual(["2027-07-01 result_click free 30"]);
    expect((await send(click)).status).toBe(204);
  });

  it("answers as usual when the database write fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = { ...deps, record: () => Promise.reject(new Error("D1 is down")) };
    expect((await handleMetricsRequest(request(SEARCH), failing)).status).toBe(204);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
});

describe("daily snapshot", () => {
  const now = new Date("2027-07-01T01:00:00Z");
  const feed = (companyId: string, lastSuccessAt: string | null) => ({
    companyId,
    urlEncrypted: "x",
    urlHost: "calendar.example",
    label: companyId,
    lastSuccessAt,
    createdAt: "2027-01-01T00:00:00.000Z",
  });

  it("sets today's company counts, without adding on a second run", async () => {
    await db.insert(company).values([
      row("unclaimed"),
      row("fresh", { status: "claimed" }),
      row("stale", { status: "claimed" }),
      row("hidden", { status: "hidden" }),
      row("removed", { status: "removed" }),
    ]);
    const tub = (companyId: string, id = companyId, active = true) =>
      ({ id, companyId, type: "wood_tub", name: id, active }) as const;
    await db
      .insert(product)
      .values([tub("fresh"), tub("fresh", "second"), tub("stale"), tub("stale", "withdrawn", false), tub("unclaimed")]);
    const rate = (productId: string, confirmedAt: string) => ({ productId, weekday: 9000, confirmedAt });
    await db.insert(productRate).values([
      // 180 days old still counts, 181 does not.
      rate("fresh", "2027-01-02"),
      rate("second", "2027-06-01"),
      rate("stale", "2027-01-01"),
      rate("withdrawn", "2027-06-01"),
      rate("unclaimed", "2027-06-01"),
    ]);
    await db
      .insert(calendarFeed)
      .values([feed("fresh", "2027-07-01T00:00:00.000Z"), feed("stale", "2027-06-01T00:00:00.000Z")]);

    await snapshotCompanies({ env, now });
    await snapshotCompanies({ env, now });

    expect(await stored()).toEqual([
      "2027-07-01 companies calendar_working 1",
      "2027-07-01 companies claimed 2",
      "2027-07-01 companies confirmed_prices 1",
      "2027-07-01 companies listed 3",
    ]);
  });

  it("runs daily, before the operator summary", () => {
    const names = DAILY_JOBS.map((job) => job.name);
    expect(names).toContain("demand-snapshot");
    expect(names.indexOf("demand-snapshot")).toBeLessThan(names.indexOf("operator-summary"));
  });
});

describe("/admin/metrics", () => {
  /** What the page's server component renders inside its Suspense boundary. */
  async function page(): Promise<string> {
    const Metrics = MetricsPage().props.children.type as () => Promise<React.ReactElement>;
    return renderToStaticMarkup(await Metrics());
  }

  it.each([null, "forged.token.value"])("shows nothing with the token %j", async (token) => {
    mocks.token = token;
    await expect(page()).rejects.toThrow("NOT_FOUND");
  });

  it("shows zeros when nothing was counted", async () => {
    mocks.token = "good";
    const html = await page();
    expect(html).toContain("12 nädalat kokku");
    expect(html).toContain("0 / 0 · 0%");
  });

  it("shows the counted weeks and marks small samples", async () => {
    mocks.token = "good";
    await addCounts(
      db,
      [
        { metric: "result_shown", dimension: "free", count: 200 },
        { metric: "result_click", dimension: "free", count: 30 },
        { metric: "result_shown", dimension: "booked", count: 40 },
        { metric: "result_click", dimension: "booked", count: 2 },
      ],
      new Date(),
    );
    const html = await page();
    expect(html).toContain("30 / 200 · 15%</td>");
    expect(html).toContain('2 / 40 · 5%<span class="text-zinc-500"> (suunav)</span>');
  });
});
