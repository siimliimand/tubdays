import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_OCCURRENCES, parseBusyIntervals } from "./parse";
import type { FeedOptions } from "./types";

const fixture = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}.ics`, import.meta.url), "utf8");

const utc = (iso: string) => Date.parse(iso);
const iso = (ms: number) => new Date(ms).toISOString().replace(":00.000Z", "Z");

const YEAR = { from: utc("2027-01-01T00:00Z"), to: utc("2028-01-01T00:00Z") };
const JUNE = { from: utc("2027-05-31T21:00Z"), to: utc("2027-06-30T21:00Z") };

function parse(text: string, window = YEAR, options?: FeedOptions) {
  const result = parseBusyIntervals(text, { ...window, options });
  if (!result.ok) throw new Error(result.code);
  return result;
}

/** `uid start end` lines, which read well in a diff. */
const lines = (text: string, window = YEAR, options?: FeedOptions) =>
  parse(text, window, options).intervals.map((i) => `${i.uid} ${iso(i.start)} ${iso(i.end)}`);

const calendar = (...events: string[]) =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", ...events, "END:VCALENDAR"].join("\r\n");

const event = (...properties: string[]) =>
  ["BEGIN:VEVENT", "UID:e", ...properties, "END:VEVENT"].join("\r\n");

/** Start dates of the intervals, for all-day or daytime events. */
const starts = (text: string, window = YEAR) =>
  parse(text, window).intervals.map((i) => iso(i.start));

describe("real-world feeds", () => {
  it("reads a Google export", () => {
    const result = parse(fixture("google"));
    expect(result.warnings).toEqual([]);
    expect(lines(fixture("google"))).toEqual([
      "google-weekly@example.invalid 2027-06-05T07:00Z 2027-06-05T15:00Z",
      "google-timed@example.invalid 2027-06-12T09:00Z 2027-06-13T09:00Z",
      "google-weekly@example.invalid 2027-06-12T07:00Z 2027-06-12T15:00Z",
      "google-allday@example.invalid 2027-06-22T21:00Z 2027-06-24T21:00Z",
      // 19 June is excluded and 26 June has moved to the 27th.
      "google-weekly@example.invalid 2027-06-27T09:00Z 2027-06-27T17:00Z",
    ].sort((a, b) => a.split(" ")[1].localeCompare(b.split(" ")[1])));
  });

  it("reads an Apple export", () => {
    const result = parse(fixture("apple"));
    expect(result.warnings).toEqual([]);
    expect(lines(fixture("apple"))).toEqual([
      "apple-tzid 2027-06-12T09:00Z 2027-06-13T09:00Z",
      "apple-floating 2027-06-18T12:00Z 2027-06-18T16:00Z",
      "apple-duration 2027-06-20T07:00Z 2027-06-21T09:00Z",
      "apple-no-end-allday 2027-06-21T21:00Z 2027-06-22T21:00Z",
      "apple-yearly 2027-06-28T21:00Z 2027-06-29T21:00Z",
    ]);
  });

  it("reads an Outlook export with a Windows time zone", () => {
    const result = parse(fixture("outlook"));
    expect(result.warnings).toEqual([]);
    expect(lines(fixture("outlook"))).toEqual([
      "040000008200E00074C5B7101A82E00800000000SERIES 2027-05-13T06:00Z 2027-05-13T07:00Z",
      "040000008200E00074C5B7101A82E00800000000TIMED 2027-06-10T11:00Z 2027-06-11T08:00Z",
      "040000008200E00074C5B7101A82E00800000000SERIES 2027-06-10T06:00Z 2027-06-10T07:00Z",
      "040000008200E00074C5B7101A82E00800000000ALLDAY 2027-06-13T21:00Z 2027-06-14T21:00Z",
      // July is cancelled.
      "040000008200E00074C5B7101A82E00800000000SERIES 2027-08-12T06:00Z 2027-08-12T07:00Z",
    ].sort((a, b) => a.split(" ")[1].localeCompare(b.split(" ")[1])));
  });
});

describe("times", () => {
  it("converts TZID, UTC and floating times", () => {
    const at = (dtstart: string, dtend: string) => lines(calendar(event(dtstart, dtend)))[0];

    expect(
      at("DTSTART;TZID=Europe/Tallinn:20270612T120000", "DTEND;TZID=Europe/Tallinn:20270613T120000"),
    ).toBe("e 2027-06-12T09:00Z 2027-06-13T09:00Z");
    expect(at("DTSTART:20270612T120000Z", "DTEND:20270612T130000Z")).toBe(
      "e 2027-06-12T12:00Z 2027-06-12T13:00Z",
    );
    expect(at("DTSTART:20270612T120000", "DTEND:20270612T130000")).toBe(
      "e 2027-06-12T09:00Z 2027-06-12T10:00Z",
    );
    // An IANA zone without a VTIMEZONE, and a DTEND in another zone.
    expect(
      at("DTSTART;TZID=Europe/London:20270612T120000", "DTEND;TZID=Europe/Tallinn:20270612T160000"),
    ).toBe("e 2027-06-12T11:00Z 2027-06-12T13:00Z");
  });

  it("uses Tallinn and warns for an unknown zone", () => {
    const text = calendar(
      event("DTSTART;TZID=Nowhere/City:20270612T120000", "DTEND;TZID=Nowhere/City:20270612T130000"),
    );
    expect(lines(text)).toEqual(["e 2027-06-12T09:00Z 2027-06-12T10:00Z"]);
    expect(parse(text).warnings).toEqual([{ code: "UNKNOWN_TIMEZONE" }]);
  });

  it("covers an all-day event in Tallinn time", () => {
    const [interval] = parse(
      calendar(event("DTSTART;VALUE=DATE:20270623", "DTEND;VALUE=DATE:20270625")),
    ).intervals;
    expect(interval).toEqual({
      uid: "e",
      start: utc("2027-06-22T21:00Z"),
      end: utc("2027-06-24T21:00Z"),
      allDay: true,
    });
  });

  it("gives an all-day event without an end one day and ignores a timed one", () => {
    expect(lines(calendar(event("DTSTART;VALUE=DATE:20270623")))).toEqual([
      "e 2027-06-22T21:00Z 2027-06-23T21:00Z",
    ]);
    expect(lines(calendar(event("DTSTART:20270623T100000Z")))).toEqual([]);
    expect(parse(calendar(event("DTSTART:20270623T100000Z"))).warnings).toEqual([]);
  });

  it("handles both clock changes", () => {
    expect(parse(fixture("dst")).warnings).toEqual([]);
    expect(lines(fixture("dst"))).toEqual([
      "overnight 2027-03-20T20:00Z 2027-03-21T08:00Z",
      // The night the clocks go forward keeps the series' 12 elapsed hours.
      "overnight 2027-03-27T20:00Z 2027-03-28T08:00Z",
      // A 23-hour day.
      "spring-day 2027-03-27T22:00Z 2027-03-28T21:00Z",
      // 03:30 does not exist: first instant after the gap.
      "gap 2027-03-28T01:00Z 2027-03-28T02:00Z",
      "autumn-weekly 2027-10-23T09:00Z 2027-10-23T10:00Z",
      "autumn-weekly 2027-10-30T09:00Z 2027-10-30T10:00Z",
      // A 25-hour day.
      "autumn-day 2027-10-30T21:00Z 2027-10-31T22:00Z",
      // 03:30 happens twice: the earlier one.
      "repeated 2027-10-31T00:30Z 2027-10-31T03:00Z",
      "autumn-weekly 2027-11-06T10:00Z 2027-11-06T11:00Z",
    ].sort((a, b) => a.split(" ")[1].localeCompare(b.split(" ")[1])));
  });

  it("returns only events that overlap the half-open window", () => {
    const text = calendar(event("DTSTART:20270612T100000Z", "DTEND:20270612T120000Z"));
    const count = (from: string, to: string) =>
      parse(text, { from: utc(from), to: utc(to) }).intervals.length;

    expect(count("2027-06-12T11:00Z", "2027-06-13T00:00Z")).toBe(1);
    expect(count("2027-06-12T12:00Z", "2027-06-13T00:00Z")).toBe(0);
    expect(count("2027-06-11T00:00Z", "2027-06-12T10:00Z")).toBe(0);
  });
});

describe("recurring events", () => {
  const saturdays = ["DTSTART;VALUE=DATE:20270102", "RRULE:FREQ=WEEKLY;BYDAY=SA"];

  it("has one interval for each Saturday of the window", () => {
    expect(starts(calendar(event(...saturdays)), JUNE)).toEqual([
      "2027-06-04T21:00Z",
      "2027-06-11T21:00Z",
      "2027-06-18T21:00Z",
      "2027-06-25T21:00Z",
    ]);
  });

  it("removes EXDATE occurrences", () => {
    const text = calendar(event(...saturdays, "EXDATE;VALUE=DATE:20270619"));
    expect(starts(text, JUNE)).toEqual([
      "2027-06-04T21:00Z",
      "2027-06-11T21:00Z",
      "2027-06-25T21:00Z",
    ]);
  });

  it("matches EXDATE in UTC, in lists and by date against timed series", () => {
    const text = calendar(
      event(
        "DTSTART;TZID=Europe/Tallinn:20270601T100000",
        "DTEND;TZID=Europe/Tallinn:20270601T110000",
        "RRULE:FREQ=DAILY;COUNT=5",
        "EXDATE:20270602T070000Z,20270603T070000Z",
        "EXDATE;VALUE=DATE:20270604",
      ),
    );
    expect(starts(text)).toEqual(["2027-06-01T07:00Z", "2027-06-05T07:00Z"]);
  });

  it("applies INTERVAL, COUNT and BYMONTHDAY", () => {
    expect(
      starts(calendar(event("DTSTART:20270601T100000Z", "DURATION:PT1H", "RRULE:FREQ=DAILY;INTERVAL=3;COUNT=3"))),
    ).toEqual(["2027-06-01T10:00Z", "2027-06-04T10:00Z", "2027-06-07T10:00Z"]);
    expect(
      starts(calendar(event("DTSTART:20270115T100000Z", "DURATION:PT1H", "RRULE:FREQ=MONTHLY;BYMONTHDAY=15;COUNT=3"))),
    ).toEqual(["2027-01-15T10:00Z", "2027-02-15T10:00Z", "2027-03-15T10:00Z"]);
  });

  it("treats UNTIL as inclusive, in UTC or as a date", () => {
    const until = (value: string) =>
      starts(
        calendar(
          event(
            "DTSTART;TZID=Europe/Tallinn:20270601T230000",
            "DURATION:PT1H",
            `RRULE:FREQ=DAILY;UNTIL=${value}`,
          ),
        ),
      ).length;

    expect(until("20270603T200000Z")).toBe(3); // exactly the third start
    expect(until("20270603T195959Z")).toBe(2);
    expect(until("20270603")).toBe(3);
  });

  it("counts occurrences before the window towards COUNT", () => {
    const text = calendar(
      event("DTSTART;VALUE=DATE:20270522", "RRULE:FREQ=WEEKLY;COUNT=3"),
    );
    expect(starts(text, JUNE)).toEqual(["2027-06-04T21:00Z"]);
  });

  it("lets an override move, cancel or filter out one occurrence", () => {
    const series = event("DTSTART:20270601T100000Z", "DURATION:PT1H", "RRULE:FREQ=DAILY;COUNT=3", "SUMMARY:Tünn");
    const override = (...extra: string[]) =>
      event("RECURRENCE-ID:20270602T100000Z", "DURATION:PT1H", ...extra);
    const moved = override("DTSTART:20270610T100000Z", "SUMMARY:Tünn");
    const cancelled = override("DTSTART:20270602T100000Z", "STATUS:CANCELLED");

    expect(starts(calendar(series, moved))).toEqual([
      "2027-06-01T10:00Z",
      "2027-06-03T10:00Z",
      "2027-06-10T10:00Z",
    ]);
    // The override may come before its series.
    expect(starts(calendar(cancelled, series))).toEqual(["2027-06-01T10:00Z", "2027-06-03T10:00Z"]);
    expect(
      parse(calendar(series, override("DTSTART:20270602T100000Z", "SUMMARY:Puhkus")), YEAR, {
        includeKeywords: ["tünn"],
      }).intervals,
    ).toHaveLength(2);
  });

  it(`stops at ${MAX_OCCURRENCES} occurrences per feed`, () => {
    const daily = (uid: string) =>
      ["BEGIN:VEVENT", `UID:${uid}`, "DTSTART;VALUE=DATE:20270101", "RRULE:FREQ=DAILY", "END:VEVENT"].join("\r\n");
    const tenYears = { from: YEAR.from, to: utc("2037-01-01T00:00Z") };
    const result = parse(calendar(daily("a"), daily("b"), event("DTSTART;VALUE=DATE:20270101")), tenYears);

    // The single event is not an expansion, so it is kept as well.
    expect(result.intervals).toHaveLength(MAX_OCCURRENCES + 1);
    expect(result.warnings).toEqual([{ code: "OCCURRENCE_LIMIT", uid: "b" }]);
  });

  it("does not spend the limit on occurrences before the window", () => {
    const text = calendar(event("DTSTART;VALUE=DATE:20100101", "RRULE:FREQ=DAILY"));
    const result = parse(text, JUNE);
    expect(result.intervals).toHaveLength(30);
    expect(result.warnings).toEqual([]);
  });

  it.each([
    "FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30",
    "FREQ=WEEKLY;BYMONTH=2;BYDAY=1MO",
    "FREQ=DAILY;BYDAY=1MO",
    // Advances decades per step: has to stop at the window's end.
    "FREQ=DAILY;INTERVAL=999;BYDAY=20TH;BYMONTH=12",
    "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30",
  ])("ends a rule that never matches: %s", (rule) => {
    const text = calendar(event("DTSTART;VALUE=DATE:20270601", `RRULE:${rule}`));
    const result = parse(text);
    expect(result.intervals.length).toBeLessThanOrEqual(1);
  });

  it.each(["FREQ=SECONDLY", "FREQ=DAILY;INTERVAL=100000000", "FREQ=YEARLY;BYWEEKNO=20"])(
    "keeps only DTSTART and warns for %s",
    (rule) => {
      const text = calendar(event("DTSTART;VALUE=DATE:20270601", `RRULE:${rule}`));
      expect(starts(text)).toEqual(["2027-05-31T21:00Z"]);
      expect(parse(text).warnings).toEqual([{ code: "UNSUPPORTED_RECURRENCE", uid: "e" }]);
    },
  );

  it("warns about RDATE", () => {
    const text = calendar(event("DTSTART;VALUE=DATE:20270601", "RDATE;VALUE=DATE:20270610"));
    expect(parse(text).warnings).toEqual([{ code: "UNSUPPORTED_RECURRENCE", uid: "e" }]);
  });
});

describe("ignored events and options", () => {
  it.each(["STATUS:CANCELLED", "TRANSP:TRANSPARENT"])("ignores %s", (property) => {
    expect(lines(calendar(event("DTSTART;VALUE=DATE:20270601", property)))).toEqual([]);
  });

  const feed = calendar(
    ...[
      ["day", "DTSTART;VALUE=DATE:20270601", "Tünn #2 – Mets"],
      ["timed", "DTSTART:20270602T100000Z\r\nDURATION:PT1H", "TÜNN hooldus"],
      // Decomposed ü, as some Apple clients write it.
      ["nfd", "DTSTART;VALUE=DATE:20270603", "Tu\u0308nn"],
      ["other", "DTSTART;VALUE=DATE:20270604", "Puhkus"],
    ].map(([uid, start, summary]) => `BEGIN:VEVENT\r\nUID:${uid}\r\n${start}\r\nSUMMARY:${summary}\r\nEND:VEVENT`),
  );
  const uids = (options: FeedOptions) => parse(feed, YEAR, options).intervals.map((i) => i.uid);

  it("applies allDayOnly, includeKeywords and excludeKeywords", () => {
    expect(uids({})).toEqual(["day", "timed", "nfd", "other"]);
    expect(uids({ allDayOnly: true })).toEqual(["day", "nfd", "other"]);
    expect(uids({ includeKeywords: ["tünn"] })).toEqual(["day", "timed", "nfd"]);
    expect(uids({ excludeKeywords: ["puhkus"] })).toEqual(["day", "timed", "nfd"]);
    expect(uids({ includeKeywords: ["tünn"], excludeKeywords: ["Hooldus"] })).toEqual(["day", "nfd"]);
    expect(uids({ includeKeywords: [""], excludeKeywords: [""] })).toHaveLength(4);
  });
});

describe("privacy and robustness", () => {
  it("returns only uid, start, end and allDay", () => {
    const result = parse(fixture("google"));
    for (const interval of result.intervals) {
      expect(Object.keys(interval).sort()).toEqual(["allDay", "end", "start", "uid"]);
    }
    expect(JSON.stringify(result)).not.toMatch(/Klient|Näidise|372/);
  });

  it("skips one broken event and counts it", () => {
    const result = parse(fixture("broken"));
    expect(result.intervals).toHaveLength(9);
    expect(result.warnings).toEqual([{ code: "INVALID_EVENT", uid: "broken-4" }]);
  });

  it.each([
    ["an impossible date", "DTSTART:20270231T100000Z"],
    ["an impossible time", "DTSTART:20270201T250000Z"],
    ["no DTSTART", "SUMMARY:x"],
    ["a bad RRULE", "DTSTART:20270201T100000Z\r\nRRULE:FREQ=SOMETIMES"],
    ["a bad DURATION", "DTSTART:20270201T100000Z\r\nDURATION:later"],
    ["an end before the start", "DTSTART:20270201T100000Z\r\nDTEND:20270201T090000Z"],
  ])("skips an event with %s", (_, properties) => {
    const result = parse(calendar(event(properties)));
    expect(result.intervals).toEqual([]);
    expect(result.warnings).toEqual([{ code: "INVALID_EVENT", uid: "e" }]);
  });

  it("skips an event that is never closed", () => {
    const open = "BEGIN:VEVENT\r\nUID:open\r\nDTSTART;VALUE=DATE:20270601";
    const result = parse(calendar(open, event("DTSTART;VALUE=DATE:20270602")));
    expect(result.intervals.map((i) => i.uid)).toEqual(["e"]);
    expect(result.warnings).toEqual([{ code: "INVALID_EVENT", uid: "open" }]);
  });

  it("accepts a BOM, LF or CRLF, folded lines and junk lines", () => {
    const text = calendar(
      event("DTSTART;VALUE=DA", " TE:20270601", "SUMMARY:Tün", "\tn", "a line without a colon"),
    );
    for (const variant of [`\uFEFF${text}`, text.replaceAll("\r\n", "\n")]) {
      expect(parse(variant, YEAR, { includeKeywords: ["tünn"] }).intervals).toHaveLength(1);
    }
  });

  it.each([
    ["HTML", "<!doctype html><title>Sign in</title>"],
    ["an empty document", ""],
    ["a cut-off calendar", "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:e\r\n"],
  ])("returns NOT_ICAL for %s", (_, text) => {
    expect(parseBusyIntervals(text, YEAR)).toEqual({ ok: false, code: "NOT_ICAL" });
  });
});

describe("the portal's own events", () => {
  const withUid = (uid: string) =>
    ["BEGIN:VEVENT", `UID:${uid}`, "DTSTART:20270612T090000Z", "DTEND:20270613T090000Z", "END:VEVENT"].join("\r\n");

  it("adds no busy time for an exported booking", () => {
    const text = calendar(withUid("booking-1@tubdays.com"), withUid("block-2@TUBDAYS.COM"), withUid("own@example.invalid"));
    expect(parse(text).intervals.map((i) => i.uid)).toEqual(["own@example.invalid"]);
    expect(parse(text).warnings).toEqual([]);
  });

  it("keeps a UID that only looks similar", () => {
    const text = calendar(withUid("a@not-tubdays.com"), withUid("tubdays.com@example.invalid"));
    expect(parse(text).intervals).toHaveLength(2);
  });
});
