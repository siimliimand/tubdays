/** Scenarios of the operator-summary spec. All companies and people here are fictional. */
import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { accountUser, calendarFeed, claimRequest, company, inquiry, jobRun, publicPrice } from "@/lib/db/schema";
import { DAILY_JOBS, runDailyJobs, type DailyJob } from "../../worker/jobs";
import { db, migrate, reset, row } from "./admin-helpers";

/** A Wednesday and a Monday, at the hour of the daily cron. */
const WEDNESDAY = "2027-06-09T01:00:00.000Z";
const MONDAY = "2027-06-07T01:00:00.000Z";
const HOUR = 3600 * 1000;
const before = (now: string, hours: number) => new Date(Date.parse(now) - hours * HOUR).toISOString();

type Mail = { to: string; subject: string; text: string };
const send = vi.fn<(mail: Mail) => Promise<{ messageId: string }>>(async () => ({ messageId: "1" }));
const environment = (extra: Record<string, unknown> = {}) =>
  ({
    ...env,
    ENVIRONMENT: "production",
    OPERATOR_EMAIL: "owner@example.invalid",
    EMAIL: { send },
    ...extra,
  }) as unknown as Cloudflare.Env;

const summary = DAILY_JOBS.at(-1)!;
/** The daily jobs as recorded by a run that went well, so that only what a test changes is wrong. */
const othersRan = (now: string) =>
  db.insert(jobRun).values(
    DAILY_JOBS.slice(0, -1).map((job) => ({
      name: job.name,
      day: now.slice(0, 10),
      runs: 1,
      failures: 0,
      lastRunAt: now,
    })),
  );
const run = async (now = WEDNESDAY, jobEnv = environment(), jobs: DailyJob[] = [summary]) =>
  runDailyJobs(jobs, { env: jobEnv, now: new Date(now) });
const mail = () => send.mock.calls[0]?.[0];

const feed = (id: string, extra: Partial<typeof calendarFeed.$inferInsert> = {}) => ({
  id,
  companyId: "acme",
  urlEncrypted: "secret",
  urlHost: "calendar.example.invalid",
  label: "Big tub",
  createdAt: "2027-01-01T00:00:00.000Z",
  lastSuccessAt: before(WEDNESDAY, 1),
  ...extra,
});
const claim = (kind: "code" | "manual" | "removal", createdAt: string, extra: Record<string, unknown> = {}) => ({
  companyId: "acme",
  kind,
  createdAt,
  email: "mari@example.com",
  name: "Mari Maasikas",
  phone: "+372 5555 0101",
  message: "Please call me",
  ...extra,
});
const request = (createdAt: string, status: "sent" | "failed" = "sent") => ({
  companyId: "acme",
  dateFrom: "2027-07-01",
  dateTo: "2027-07-02",
  place: "Tartu",
  name: "Jüri Juurikas",
  email: "juri@example.com",
  phone: "+372 5555 0202",
  message: "Is it free?",
  status,
  createdAt,
});

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.delete(accountUser);
  await db.delete(jobRun);
  await db.insert(company).values(row("acme", { name: "Acme Saunad", status: "claimed" }));
  vi.restoreAllMocks();
  send.mockClear();
});

describe("what needs attention", () => {
  it("names a backup that failed in this run", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await othersRan(before(WEDNESDAY, 24));
    const failing = DAILY_JOBS.slice(0, -1).map((job) => ({
      name: job.name,
      run: async () => {
        if (job.name === "database-backup") throw new TypeError("no bucket");
      },
    }));
    await run(WEDNESDAY, environment(), [...failing, summary]);
    expect(send).toHaveBeenCalledOnce();
    expect(mail()).toMatchObject({ to: "owner@example.invalid", subject: "[portal production] Vajab tähelepanu: 1" });
    expect(mail().text).toContain("Töö database-backup ebaõnnestus. Kordi: 1, viga: TypeError.");
    expect(mail().text).not.toContain("no bucket");
  });

  it("reports a calendar job that stopped, only while there are calendars", async () => {
    const lastRunAt = before(WEDNESDAY, 27);
    await othersRan(WEDNESDAY);
    await db.insert(jobRun).values({ name: "calendar-sync", day: "2027-06-07", runs: 96, failures: 0, lastRunAt });
    await run();
    expect(send).not.toHaveBeenCalled();

    await db.insert(calendarFeed).values(feed("one"));
    await run();
    expect(mail().text).toContain("Töö calendar-sync pole üle 26 tunni käinud.");
  });

  it("counts a waiting removal, its age and the link", async () => {
    await othersRan(WEDNESDAY);
    await db.insert(claimRequest).values([
      claim("removal", before(WEDNESDAY, 72)),
      claim("removal", before(WEDNESDAY, 96), { status: "rejected", decidedAt: WEDNESDAY }),
      claim("code", before(WEDNESDAY, 1)),
    ]);
    await run();
    expect(mail().text).toContain("eemaldamistaotlusi: 1, vanima vanus päevades: 3.");
    expect(mail().text).toContain("https://tubdays.com/admin/claims");
    expect(mail().text).not.toContain("ülevõtmise");
  });

  it("counts inquiries that failed in the last 24 hours", async () => {
    await othersRan(WEDNESDAY);
    await db
      .insert(inquiry)
      .values([
        request(before(WEDNESDAY, 2), "failed"),
        request(before(WEDNESDAY, 25), "failed"),
        request(before(WEDNESDAY, 2)),
      ]);
    await run();
    expect(mail().text).toContain("saatmata jäänud päringuid: 1.\nhttps://tubdays.com/admin/inquiries");
  });

  it("counts the calendars of claimed companies not read for over 24 hours", async () => {
    await othersRan(WEDNESDAY);
    await db.insert(jobRun).values({
      name: "calendar-sync",
      day: "2027-06-09",
      runs: 1,
      failures: 0,
      lastRunAt: before(WEDNESDAY, 0),
    });
    await db.insert(company).values(row("gone"));
    await db.insert(calendarFeed).values([
      feed("fresh"),
      feed("old", { lastSuccessAt: before(WEDNESDAY, 25) }),
      feed("never", { lastSuccessAt: null }),
      feed("new", { lastSuccessAt: null, createdAt: before(WEDNESDAY, 3) }),
      feed("unclaimed", { companyId: "gone", lastSuccessAt: null }),
    ]);
    await run();
    expect(mail().text).toContain("lugemata kalendreid: 2.\nhttps://tubdays.com/admin/calendars");
  });

  it("sends nothing on a quiet weekday", async () => {
    await othersRan(WEDNESDAY);
    await run();
    expect(send).not.toHaveBeenCalled();
  });

  it("records its own failure to send", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await othersRan(MONDAY);
    send.mockRejectedValueOnce(new Error("rejected"));
    await run(MONDAY);
    const [own] = (await db.select().from(jobRun)).filter((record) => record.name === "operator-summary");
    expect(own).toMatchObject({ failures: 1, lastError: "EmailSendError" });
  });
});

describe("Monday", () => {
  it("says all is well and gives the week's counts", async () => {
    await othersRan(MONDAY);
    await db.insert(inquiry).values([request(before(MONDAY, 48)), request(before(MONDAY, 200))]);
    await db.insert(claimRequest).values([
      claim("manual", before(MONDAY, 48), { status: "approved", decidedAt: MONDAY }),
      claim("code", before(MONDAY, 48), { status: "approved", decidedAt: MONDAY }),
      claim("code", before(MONDAY, 2)),
      claim("manual", before(MONDAY, 200), { status: "rejected", decidedAt: MONDAY }),
    ]);
    const price = (checkedAt: string) => ({
      companyId: "acme",
      amount: 5000,
      sourceUrl: "https://example.invalid/",
      checkedAt,
    });
    // Fresh, due for a check, and too old to show.
    await db.insert(publicPrice).values([price("2027-06-01"), price("2027-02-01"), price("2026-06-01")]);
    await run(MONDAY);
    expect(mail().subject).toBe("[portal production] Kõik on korras");
    expect(mail().text).toContain("Uusi päringuid: 1\nUusi ülevõtmistaotlusi: 2\n");
    expect(mail().text).toContain("Ülevaatamist ootavaid hindu: 1\nAegumise tõttu peidetud hindu: 1\n");
  });
});

describe("no personal data", () => {
  it("has only counts, ages and admin links", async () => {
    await othersRan(MONDAY);
    await db.insert(claimRequest).values([claim("manual", before(MONDAY, 30)), claim("removal", before(MONDAY, 30))]);
    await db.insert(inquiry).values(request(before(MONDAY, 2), "failed"));
    await db.insert(calendarFeed).values(feed("old", { lastSuccessAt: null }));
    await run(MONDAY);
    const { subject, text } = mail();
    expect(text).toContain("ülevõtmise taotlusi: 1, vanima vanus päevades: 2.");
    for (const secret of ["Mari", "Jüri", "Acme", "@", "5555", "Please", "free?", "Tartu", "Big tub", "calendar.example"]) {
      expect(`${subject}\n${text}`).not.toContain(secret);
    }
  });
});

describe("recipient", () => {
  it("sends nothing without OPERATOR_EMAIL, logs it once and does not fail", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await run(MONDAY, environment({ OPERATOR_EMAIL: undefined }));
    expect(send).not.toHaveBeenCalled();
    expect(log.mock.calls).toEqual([["No operator summary: OPERATOR_EMAIL is not set"]]);
    expect(error).not.toHaveBeenCalled();
  });

  it("goes to the test address outside production, or nowhere", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    await othersRan(MONDAY);
    await run(MONDAY, environment({ ENVIRONMENT: "staging" }));
    expect(send).not.toHaveBeenCalled();

    await run(MONDAY, environment({ ENVIRONMENT: "staging", EMAIL_TEST_RECIPIENT: "test@example.invalid" }));
    expect(mail()).toMatchObject({ to: "test@example.invalid" });
    expect(mail().subject).toContain("[portal staging]");
    expect(mail().text).toContain("https://staging.tubdays.com/admin/reports");
  });
});

describe("retention", () => {
  it("deletes records older than 90 days, also when nothing is sent", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const record = (day: string) => ({ name: "old-job", day, runs: 1, failures: 0, lastRunAt: `${day}T01:00:00.000Z` });
    // 90 and 91 days before 9 June.
    await db.insert(jobRun).values([record("2027-03-11"), record("2027-03-10")]);
    await run(WEDNESDAY, environment({ OPERATOR_EMAIL: undefined }));
    const days = (await db.select().from(jobRun)).filter((r) => r.name === "old-job").map((r) => r.day);
    expect(days).toEqual(["2027-03-11"]);
  });
});
