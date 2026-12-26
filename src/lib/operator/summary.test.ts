import { describe, expect, it } from "vitest";
import { attentionItems, isMonday, summaryEmail, type Facts, type JobRecord } from "./summary";

/** A Wednesday, 03:00 in Tallinn. */
const NOW = new Date("2027-01-06T01:00:00Z");
const HOUR = 3600 * 1000;
const ago = (hours: number) => new Date(NOW.getTime() - hours * HOUR).toISOString();
const ORIGIN = "https://tubdays.com";

const record = (extra: Partial<JobRecord> = {}): JobRecord => ({
  name: "database-backup",
  day: "2027-01-06",
  failures: 0,
  lastError: null,
  lastRunAt: ago(0),
  ...extra,
});
const facts = (extra: Partial<Facts> = {}): Facts => ({
  records: [record()],
  expected: ["database-backup"],
  removals: [],
  manualClaims: [],
  unsentInquiries: 0,
  silentFeeds: 0,
  ...extra,
});
const week = { inquiries: 4, claims: 2, pricesDue: 3, pricesHidden: 1 };

describe("failed jobs", () => {
  it("counts yesterday and today, and keeps the latest error", () => {
    const records = [
      record({ failures: 1, lastError: "TypeError" }),
      record({ day: "2027-01-05", failures: 2, lastError: "RangeError" }),
      record({ day: "2027-01-04", failures: 5, lastError: "Error" }),
    ];
    expect(attentionItems(facts({ records }), NOW)).toEqual([
      { kind: "jobFailed", job: "database-backup", failures: 3, error: "TypeError" },
    ]);
  });

  it("leaves out older failures", () => {
    const records = [record(), record({ day: "2027-01-04", failures: 1, lastError: "Error" })];
    expect(attentionItems(facts({ records }), NOW)).toEqual([]);
  });
});

describe("missed runs", () => {
  const missed = (lastRunAt: string, now = NOW) =>
    attentionItems(facts({ records: [record({ lastRunAt, day: lastRunAt.slice(0, 10) })] }), now);

  it("allows exactly 26 hours", () => {
    expect(missed(ago(26))).toEqual([]);
    expect(missed(new Date(Date.parse(ago(26)) - 1).toISOString())).toEqual([
      { kind: "jobMissed", job: "database-backup" },
    ]);
  });

  it("reports a job that never ran", () => {
    expect(attentionItems(facts({ expected: ["database-backup", "calendar-sync"] }), NOW)).toEqual([
      { kind: "jobMissed", job: "calendar-sync" },
    ]);
  });

  it("measures elapsed hours over the clock changes", () => {
    // 25 hours apart on the wall clock of the autumn change, 24 in fact.
    expect(missed("2027-10-30T01:00:00Z", new Date("2027-10-31T01:00:00Z"))).toEqual([]);
    expect(missed("2027-03-27T01:00:00Z", new Date("2027-03-28T03:30:00Z"))).toHaveLength(1);
  });
});

describe("waiting requests", () => {
  it("counts them with the age of the oldest in Tallinn days", () => {
    // Just after midnight of 3 January in Tallinn, though still the 2nd in UTC.
    const items = attentionItems(facts({ removals: ["2027-01-02T22:30:00Z", ago(1)], manualClaims: [ago(0)] }), NOW);
    expect(items).toEqual([
      { kind: "removals", count: 2, oldestDays: 3 },
      { kind: "manualClaims", count: 1, oldestDays: 0 },
    ]);
  });
});

describe("Monday", () => {
  it.each([
    ["winter, Sunday 23:59", "2027-01-03T21:59:00Z", false],
    ["winter, Monday 00:00", "2027-01-03T22:00:00Z", true],
    ["winter, Monday 23:59", "2027-01-04T21:59:00Z", true],
    ["winter, Tuesday 00:00", "2027-01-04T22:00:00Z", false],
    ["after the spring change, Sunday 23:59", "2027-03-28T20:59:00Z", false],
    ["after the spring change, Monday 00:00", "2027-03-28T21:00:00Z", true],
    ["after the autumn change, Sunday 23:59", "2027-10-31T21:59:00Z", false],
    ["after the autumn change, Monday 00:00", "2027-10-31T22:00:00Z", true],
  ])("%s", (_, at, monday) => {
    expect(isMonday(new Date(at))).toBe(monday);
  });
});

describe("the email", () => {
  it("is not sent on an empty day", () => {
    expect(attentionItems(facts(), NOW)).toEqual([]);
    expect(summaryEmail([], null, ORIGIN)).toBeNull();
  });

  it("says all is well on a quiet Monday, with the week's counts", () => {
    expect(summaryEmail([], week, ORIGIN)).toEqual({
      subject: "Kõik on korras",
      text: [
        "Kõik on korras, miski ei vaja tähelepanu.",
        "",
        "Viimased 7 päeva ja hinnad:",
        "Uusi päringuid: 4",
        "Uusi ülevõtmistaotlusi: 2",
        "Ülevaatamist ootavaid hindu: 3",
        "Aegumise tõttu peidetud hindu: 1",
        "https://tubdays.com/admin/reports",
      ].join("\n"),
    });
  });

  it("names the jobs and links to the admin pages", () => {
    const email = summaryEmail(
      [
        { kind: "jobFailed", job: "database-backup", failures: 1, error: "TypeError" },
        { kind: "jobMissed", job: "calendar-sync" },
        { kind: "removals", count: 1, oldestDays: 3 },
        { kind: "manualClaims", count: 2, oldestDays: 0 },
        { kind: "inquiries", count: 1 },
        { kind: "feeds", count: 5 },
      ],
      null,
      ORIGIN,
    )!;
    expect(email.subject).toBe("Vajab tähelepanu: 6");
    expect(email.text).toContain("database-backup ebaõnnestus. Kordi: 1, viga: TypeError.");
    expect(email.text).toContain("Töö calendar-sync pole üle 26 tunni käinud.");
    expect(email.text).toContain("vanima vanus päevades: 3. Tähtaeg on 2 tööpäeva.\nhttps://tubdays.com/admin/claims");
    expect(email.text).toContain("päringuid: 1.\nhttps://tubdays.com/admin/inquiries");
    expect(email.text).toContain("kalendreid: 5.\nhttps://tubdays.com/admin/calendars");
    expect(email.text).not.toContain("{");
  });
});
