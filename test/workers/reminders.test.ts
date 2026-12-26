/** Scenarios of the company-reminders spec. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  accountUser,
  calendarFeed,
  company,
  companyReminder,
  companyUser,
  product,
  productRate,
  publicPrice,
} from "@/lib/db/schema";
import { addDays, localDate } from "@/lib/pricing";
import { sendReminders } from "@/lib/reminders/job";
import { DAILY_JOBS } from "../../worker/jobs";
import { db, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({
  mail: [] as { to: string; from?: string; replyTo?: string; subject: string; text: string; tag: string }[],
  failFor: new Set<string>(),
}));
vi.mock("@/lib/email", () => ({
  sendEmail: async (input: (typeof mocks.mail)[number]) => {
    if (mocks.failFor.has(input.to)) throw new Error("E_REJECTED");
    mocks.mail.push(input);
  },
}));

const NOW = "2027-06-30T01:00:00.000Z";
const today = localDate("2027-06-30");
const aged = (days: number) => addDays(today, -days);
const hoursAgo = (hours: number, from = NOW) => new Date(Date.parse(from) - hours * 3600_000).toISOString();
const later = (days: number) => new Date(Date.parse(NOW) + days * 86_400_000).toISOString();

const production = () => ({ ...env, ENVIRONMENT: "production" }) as unknown as Cloudflare.Env;
const staging = (recipient?: string) =>
  ({ ...env, ENVIRONMENT: "staging", EMAIL_TEST_RECIPIENT: recipient }) as unknown as Cloudflare.Env;
const run = (now = NOW, jobEnv = production()) => sendReminders({ env: jobEnv, now: new Date(now) });

const linked = (companyId: string, userId: string, extra: Partial<typeof companyUser.$inferInsert> = {}) => ({
  companyId,
  userId,
  termsVersion: "1",
  termsAcceptedAt: "2027-01-01",
  createdAt: "2027-01-01",
  ...extra,
});
const price = (companyId: string, age: number, productId: string | null = null) => ({
  companyId,
  productId,
  amount: 8000,
  sourceUrl: "https://example.com/hinnad",
  checkedAt: aged(age),
});
const feed = (
  id: string,
  companyId: string,
  success: number | null,
  extra: Partial<typeof calendarFeed.$inferInsert> = {},
) => ({
  id,
  companyId,
  label: id,
  urlHost: "calendar.secret-host.example",
  urlEncrypted: "encrypted-secret-link",
  lastSuccessAt: success === null ? null : hoursAgo(success),
  createdAt: hoursAgo(1000),
  ...extra,
});

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.delete(accountUser);
  const claimed = { status: "claimed", priceStatus: "public_from" } as const;
  await db.insert(company).values([
    row("acme", { name: "Acme", ...claimed }),
    row("other", { name: "Other", ...claimed }),
    row("unclaimed", { priceStatus: "public_from" }),
  ]);
  await db.insert(accountUser).values(
    ["mari", "juri", "new"].map((id) => ({ id, email: `${id}@example.com`, createdAt: "2027-01-01" })),
  );
  await db.insert(companyUser).values([
    linked("acme", "mari", { statsEmail: false }),
    linked("acme", "new", { termsVersion: null, termsAcceptedAt: null }),
    linked("other", "juri"),
    linked("unclaimed", "juri"),
  ]);
  mocks.mail.length = 0;
  mocks.failFor.clear();
});

const sent = () => mocks.mail.map((m) => `${m.to.split("@")[0]} ${m.subject}`).sort();
const rows = () => db.select().from(companyReminder);

describe("price reminders", () => {
  it("warns at 150 days, naming the day the price will be hidden", async () => {
    await db.insert(publicPrice).values([price("acme", 150), price("other", 149)]);
    await run();
    expect(sent()).toEqual(["mari Acme: vanim hind peidetakse 31.07.2027"]);
    const [mail] = mocks.mail;
    expect(mail).toMatchObject({ replyTo: "info@tubdays.com", tag: "reminder" });
    expect(mail.from).toBeUndefined();
    expect(mail.text).toContain("31.01.2027");
    expect(mail.text).toContain("https://tubdays.com/minu/acme");
  });

  it("does not repeat a warning, and says once that the price is hidden", async () => {
    await db.insert(publicPrice).values(price("acme", 150));
    await run();
    await run(later(1));
    expect(mocks.mail).toHaveLength(1);
    await run(later(31));
    await run(later(32));
    expect(sent()).toEqual(["mari Acme: aegunud hind on peidetud", "mari Acme: vanim hind peidetakse 31.07.2027"]);
  });

  it("warns again after the prices are confirmed and age once more", async () => {
    await db.insert(publicPrice).values(price("acme", 150));
    await run();
    await db.update(publicPrice).set({ checkedAt: today });
    await run(later(1));
    expect(mocks.mail).toHaveLength(1);
    await run(later(150));
    expect(mocks.mail).toHaveLength(2);
  });

  it("sends nothing about an unclaimed company or one that shows no price", async () => {
    await db.update(company).set({ priceStatus: "none" }).where(eq(company.id, "other"));
    await db.insert(publicPrice).values([price("unclaimed", 200), price("other", 200)]);
    await run();
    expect(mocks.mail).toEqual([]);
  });

  describe("with products and rates", () => {
    const rate = (productId: string, age: number) => ({ productId, weekday: 9000, confirmedAt: aged(age) });
    beforeEach(async () => {
      await db.update(company).set({ priceStatus: "confirmed" }).where(eq(company.id, "acme"));
      await db.insert(product).values([
        { id: "tub", companyId: "acme", type: "wood_tub", name: "Tünn" },
        { id: "gone", companyId: "acme", type: "wood_tub", name: "Vana", active: false },
      ]);
    });

    it("goes by the rate's date rather than the product's public price", async () => {
      await db.insert(publicPrice).values(price("acme", 200, "tub"));
      await db.insert(productRate).values(rate("tub", 10));
      await run();
      expect(mocks.mail).toEqual([]);
    });

    it("warns about an old rate", async () => {
      await db.insert(productRate).values(rate("tub", 160));
      await run();
      expect(sent()).toEqual(["mari Acme: vanim hind peidetakse 21.07.2027"]);
    });

    it("ignores withdrawn products, and company-wide prices that a fresh rate replaces", async () => {
      await db.insert(publicPrice).values([price("acme", 200), price("acme", 200, "gone")]);
      await db.insert(productRate).values([rate("tub", 10), rate("gone", 200)]);
      await run();
      expect(mocks.mail).toEqual([]);
    });
  });
});

describe("calendar reminders", () => {
  it("names a calendar not read for 25 hours by its label, never its link", async () => {
    await db.insert(calendarFeed).values([feed("Suur tünn", "acme", 25), feed("Saun", "acme", 24)]);
    await run();
    expect(sent()).toEqual(["mari Acme: kalendri lugemine ei õnnestu"]);
    const { text } = mocks.mail[0];
    expect(text).toContain("- Suur tünn");
    expect(text).not.toContain("- Saun");
    expect(text).not.toMatch(/secret|\.ics/);
  });

  it("sends one email per company, once", async () => {
    await db.insert(calendarFeed).values([feed("a", "acme", 30), feed("b", "acme", null), feed("c", "other", 1)]);
    await run();
    await run(hoursAgo(-1));
    expect(mocks.mail).toHaveLength(1);
    expect(mocks.mail[0].text).toContain("- a\n- b");
  });

  it("tells again after a recovery and a new failure", async () => {
    await db.insert(calendarFeed).values(feed("a", "acme", 25));
    await run();
    await db.update(calendarFeed).set({ lastSuccessAt: NOW });
    await run(hoursAgo(-1));
    await run(later(2));
    await run(later(3));
    expect(mocks.mail).toHaveLength(2);
  });

  it("emails no company when four calendars exist and none was read", async () => {
    await db
      .insert(calendarFeed)
      .values([feed("a", "acme", 25), feed("b", "acme", 30), feed("c", "other", 40), feed("d", "other", null)]);
    await run();
    expect(mocks.mail).toEqual([]);
    expect(await rows()).toEqual([]);
  });

  it("ignores the calendars of unclaimed companies", async () => {
    await db.insert(calendarFeed).values(feed("a", "unclaimed", 100));
    await run();
    expect(mocks.mail).toEqual([]);
  });
});

describe("safe sending", () => {
  beforeEach(async () => {
    await db.insert(publicPrice).values([price("acme", 150), price("other", 150)]);
  });

  it("goes on after a rejected message and tries that one again", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.failFor.add("mari@example.com");
    await run();
    expect(sent()).toEqual(["juri Other: vanim hind peidetakse 31.07.2027"]);
    expect(await rows()).toHaveLength(1);
    expect(String(error.mock.calls)).not.toContain("@");
    mocks.failFor.clear();
    await run(later(1));
    expect(sent()).toEqual([
      "juri Other: vanim hind peidetakse 31.07.2027",
      "mari Acme: vanim hind peidetakse 31.07.2027",
    ]);
    error.mockRestore();
  });

  it("retries only the user whose message was rejected", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await db.insert(companyUser).values(linked("acme", "juri"));
    mocks.failFor.add("juri@example.com");
    await run();
    mocks.failFor.clear();
    await run(later(1));
    expect(sent().map((line) => line.split(":")[0])).toEqual(["juri Acme", "juri Other", "mari Acme"]);
    error.mockRestore();
  });

  it("sends each once when two runs overlap", async () => {
    await Promise.all([run(), run()]);
    expect(mocks.mail).toHaveLength(2);
  });

  it("sends nothing on staging without a test recipient, and can still send later", async () => {
    await run(NOW, staging());
    expect(mocks.mail).toEqual([]);
    expect(await rows()).toEqual([]);
  });

  it("sends only to the test recipient on staging", async () => {
    await run(NOW, staging("test@example.com"));
    expect(mocks.mail.map((m) => m.to)).toEqual(["test@example.com", "test@example.com"]);
    expect(mocks.mail[0].text).toContain("https://staging.tubdays.com/minu/");
  });

  it("is a daily job, before the summary", () => {
    const names = DAILY_JOBS.map((job) => job.name);
    expect(DAILY_JOBS.find((job) => job.name === "company-reminders")?.run).toBe(sendReminders);
    expect(names.indexOf("company-reminders")).toBeLessThan(names.indexOf("operator-summary"));
  });
});
