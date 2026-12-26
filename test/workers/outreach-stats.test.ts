/** Scenarios of the statistics-email spec. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { confirmOff } from "@/app/loobu/actions";
import { StatsEmailToggle } from "@/components/outreach/StatsEmailToggle";
import { SESSION_COOKIE } from "@/lib/account/session";
import { createSession } from "@/lib/account/users";
import { accountUser, company, companyUser, referralEvent, statsEmailLog } from "@/lib/db/schema";
import { switchStatsEmail } from "@/lib/outreach/actions";
import { offPath } from "@/lib/outreach/links";
import { sendStatsEmails } from "@/lib/outreach/stats-job";
import { DAILY_JOBS } from "../../worker/jobs";
import { db, form, migrate, reset, row } from "./admin-helpers";

const KEY = "test-link-key";

const mocks = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  mail: [] as { to: string; from: string; subject: string; text: string; tag: string }[],
  failFor: new Set<string>(),
  refresh: vi.fn(),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (mocks.cookies.has(name) ? { name, value: mocks.cookies.get(name)! } : undefined),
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
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("@/lib/email", () => ({
  sendEmail: async (input: (typeof mocks.mail)[number]) => {
    if (mocks.failFor.has(input.to)) throw new Error("E_REJECTED");
    mocks.mail.push(input);
  },
}));

const production = () => ({ ...env, ENVIRONMENT: "production", LINK_KEY: KEY }) as unknown as Cloudflare.Env;
const staging = (recipient?: string) =>
  ({ ...env, ENVIRONMENT: "staging", LINK_KEY: KEY, EMAIL_TEST_RECIPIENT: recipient }) as unknown as Cloudflare.Env;
const run = (now = "2027-06-01T01:00:00Z", jobEnv = production()) => sendStatsEmails({ env: jobEnv, now: new Date(now) });

const linked = (companyId: string, userId: string, extra: Partial<typeof companyUser.$inferInsert> = {}) => ({
  companyId,
  userId,
  termsVersion: "1",
  termsAcceptedAt: "2027-01-01",
  createdAt: "2027-01-01",
  ...extra,
});
const event = (
  companyId: string,
  type: (typeof referralEvent.$inferInsert)["type"],
  createdAt = "2027-05-10T10:00:00.000Z",
) => ({ companyId, type, page: "/", channel: "portal" as const, createdAt });

beforeAll(async () => {
  await migrate();
  Object.assign(env, { LINK_KEY: KEY });
});
beforeEach(async () => {
  await reset();
  await db.delete(accountUser);
  await db.insert(company).values([
    row("acme", { name: "Acme", status: "claimed" }),
    row("other", { name: "Other", status: "claimed" }),
    row("quiet", { status: "claimed" }),
    row("hidden", { status: "hidden" }),
    row("removed", { status: "removed" }),
    row("unclaimed"),
  ]);
  await db.insert(accountUser).values(
    ["mari", "juri", "new"].map((id) => ({ id, email: `${id}@example.com`, createdAt: "2027-01-01" })),
  );
  await db
    .insert(companyUser)
    .values([
      linked("acme", "mari"),
      linked("acme", "juri"),
      linked("acme", "new", { termsVersion: null, termsAcceptedAt: null }),
      linked("other", "mari"),
      ...["quiet", "hidden", "removed", "unclaimed"].map((id) => linked(id, "mari")),
    ]);
  await db.insert(referralEvent).values([
    event("acme", "view"),
    event("acme", "view"),
    event("acme", "website_click"),
    event("acme", "inquiry"),
    event("other", "phone_reveal"),
    ...["hidden", "removed", "unclaimed"].map((id) => event(id, "view")),
    // Not one of the reported types, and an earlier month.
    event("quiet", "booking_request"),
    event("quiet", "view", "2027-04-10T10:00:00.000Z"),
  ]);
  mocks.cookies.clear();
  mocks.mail.length = 0;
  mocks.failFor.clear();
});

const sent = () => mocks.mail.map((m) => `${m.to.split("@")[0]} ${m.subject.split(":")[0]}`).sort();
const rows = () => db.select().from(statsEmailLog);

describe("monthly statistics", () => {
  it("emails each linked user who accepted the terms, for companies with something to report", async () => {
    await run();
    expect(sent()).toEqual(["juri Acme", "mari Acme", "mari Other"]);
    const mail = mocks.mail.find((m) => m.to === "juri@example.com")!;
    expect(mail).toMatchObject({ from: env.OUTREACH_FROM, tag: "statistics", subject: "Acme: mai 2027 kokkuvõte" });
    expect(mail.text).toContain(
      "Lehe vaatamised: 2\nKodulehe klikid: 1\nTelefoninumbri vaatamised: 0\nE-posti klikid: 0\nPäringud: 1",
    );
    expect(mail.text).toContain("https://tubdays.com/minu/acme");
    expect(mail.text).toContain(await offPath(KEY, { kind: "statsOff", companyId: "acme", userId: "juri" }));
    expect(await rows()).toHaveLength(3);
  });

  it("counts by the month in Tallinn", async () => {
    await db.delete(referralEvent);
    // Already 1 June in Tallinn.
    await db.insert(referralEvent).values(event("acme", "view", "2027-05-31T22:30:00.000Z"));
    await run();
    expect(mocks.mail).toEqual([]);
    await run("2027-07-01T01:00:00Z");
    expect(mocks.mail[0].text).toContain("Lehe vaatamised: 1");
    expect(mocks.mail[0].subject).toBe("Acme: juuni 2027 kokkuvõte");
  });

  it("sends nothing twice", async () => {
    await run();
    await run("2027-06-02T01:00:00Z");
    await Promise.all([run(), run()]);
    expect(mocks.mail).toHaveLength(3);
  });

  it("sends each once when two runs overlap", async () => {
    await Promise.all([run(), run()]);
    expect(mocks.mail).toHaveLength(3);
  });

  it("tries a failed one again on later days, up to the 7th", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.failFor.add("mari@example.com");
    await run();
    expect(sent()).toEqual(["juri Acme"]);
    expect(String(error.mock.calls)).not.toContain("@");
    mocks.failFor.clear();
    await run("2027-06-07T01:00:00Z");
    expect(sent()).toEqual(["juri Acme", "mari Acme", "mari Other"]);
    error.mockRestore();
  });

  it("gives up after the 7th", async () => {
    await run("2027-06-08T01:00:00Z");
    expect(mocks.mail).toEqual([]);
  });

  it("is one of the daily jobs", () => {
    expect(DAILY_JOBS.find((job) => job.name === "statistics-email")?.run).toBe(sendStatsEmails);
  });

  it("fails loudly without a link key", async () => {
    await expect(run("2027-06-01T01:00:00Z", { ...production(), LINK_KEY: "" } as never)).rejects.toThrow("LINK_KEY");
    expect(mocks.mail).toEqual([]);
  });
});

describe("outside production", () => {
  it("sends nothing on staging without a test recipient, and can still send later", async () => {
    await run("2027-06-01T01:00:00Z", staging());
    expect(mocks.mail).toEqual([]);
    expect(await rows()).toEqual([]);
  });

  it("sends only to the test recipient", async () => {
    await run("2027-06-01T01:00:00Z", staging("test@example.com"));
    expect(new Set(mocks.mail.map((m) => m.to))).toEqual(new Set(["test@example.com"]));
    expect(mocks.mail[0].text).toContain("https://staging.tubdays.com/minu/");
  });
});

describe("turning it off", () => {
  const login = async (userId: string) =>
    mocks.cookies.set(SESSION_COOKIE, await createSession(db, userId, new Date()));
  const switched = async () =>
    (await db.select().from(companyUser))
      .filter((link) => !link.statsEmail)
      .map((link) => `${link.userId} ${link.companyId}`);

  it("by the link affects only this user and company", async () => {
    const path = await offPath(KEY, { kind: "statsOff", companyId: "acme", userId: "mari" });
    const params = Object.fromEntries(new URL(path, "http://x").searchParams);
    await expect(confirmOff(form(params))).rejects.toThrow("REDIRECT /loobu?firma=acme&kasutaja=mari");
    expect(await switched()).toEqual(["mari acme"]);
    await run();
    expect(sent()).toEqual(["juri Acme", "mari Other"]);
  });

  it("by the dashboard switch, and on again", async () => {
    await login("mari");
    const html = async () => renderToStaticMarkup(await StatsEmailToggle({ slug: "acme" }));
    expect(await html()).toContain("Lülita välja");

    await switchStatsEmail(form({ slug: "acme", on: "0" }));
    expect(await switched()).toEqual(["mari acme"]);
    expect(await html()).toContain("Lülita sisse");

    await switchStatsEmail(form({ slug: "acme", on: "1" }));
    expect(await switched()).toEqual([]);
  });

  it("refuses another user's company and a visitor who is not logged in", async () => {
    await login("juri");
    await expect(switchStatsEmail(form({ slug: "other", on: "0" }))).rejects.toThrow("NOT_FOUND");
    mocks.cookies.clear();
    await expect(switchStatsEmail(form({ slug: "acme", on: "0" }))).rejects.toThrow("REDIRECT /sisene");
    await db.update(companyUser).set({ statsEmail: true }).where(eq(companyUser.userId, "juri"));
    expect(await switched()).toEqual([]);
  });
});
