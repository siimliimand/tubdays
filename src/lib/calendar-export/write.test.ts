import ICAL from "ical.js";
import { describe, expect, it } from "vitest";
import { toInstant, toLocal } from "../availability/tz";
import { asInstant } from "../availability/types";
import { parseBusyIntervals, PORTAL_UID_DOMAIN } from "../ical";
import { writeCalendar, type ExportEvent } from "./write";

const NOW = new Date("2027-06-01T08:30:00.500Z");

const event = (overrides: Partial<ExportEvent> = {}): ExportEvent => ({
  uid: "booking-1@example.invalid",
  start: toInstant("2027-06-12", "12:00"),
  end: toInstant("2027-06-13", "11:00"),
  summary: "Tünn 1: Broneering",
  ...overrides,
});

const write = (...events: ExportEvent[]) => writeCalendar(events, { name: "Test Tünnirent", now: NOW });

const unfold = (text: string) => text.replace(/\r\n /g, "");

const octets = (line: string) => new TextEncoder().encode(line).length;

describe("structure", () => {
  it("writes CRLF lines with UTC times", () => {
    expect(write(event({ description: "https://tubdays.com/minu/test" }))).toBe(
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//tubdays.com//Bookings//ET",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:Test Tünnirent",
        "BEGIN:VEVENT",
        "UID:booking-1@example.invalid",
        "DTSTAMP:20270601T083000Z",
        "DTSTART:20270612T090000Z",
        "DTEND:20270613T080000Z",
        "SUMMARY:Tünn 1: Broneering",
        "DESCRIPTION:https://tubdays.com/minu/test",
        "STATUS:CONFIRMED",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n"),
    );
  });

  it("marks a request as tentative", () => {
    expect(write(event({ tentative: true }))).toContain("\r\nSTATUS:TENTATIVE\r\n");
  });

  it("writes a calendar without events", () => {
    const text = write();
    expect(text).not.toContain("VEVENT");
    expect(parseBusyIntervals(text, { from: 0, to: Date.UTC(2030, 0) })).toMatchObject({ ok: true, intervals: [] });
  });
});

describe("folding", () => {
  // One, two, three and four octets a character.
  const summary = `${"a".repeat(80)}${"õ".repeat(80)}${"€".repeat(60)}${"🛁".repeat(40)}`;

  it("keeps every line within 75 octets without splitting a character", () => {
    const text = write(event({ summary }));
    const lines = text.split("\r\n");
    expect(Math.max(...lines.map(octets))).toBeLessThanOrEqual(75);
    // A split surrogate pair would be encoded as U+FFFD and not survive a round trip.
    for (const line of lines) expect(new TextDecoder().decode(new TextEncoder().encode(line))).toBe(line);
    expect(unfold(text)).toContain(`\r\nSUMMARY:${summary}\r\n`);
  });

  it("does not fold a line of exactly 75 octets", () => {
    const fits = "x".repeat(75 - "SUMMARY:".length);
    expect(write(event({ summary: fits }))).toContain(`\r\nSUMMARY:${fits}\r\n`);
    expect(write(event({ summary: `${fits}y` }))).toContain(`\r\nSUMMARY:${fits}\r\n y\r\n`);
  });
});

describe("escaping", () => {
  it("escapes backslashes, separators and line breaks", () => {
    const text = write(event({ summary: "a\\b;c,d\r\ne\nf\rg\u0000h\ti" }));
    expect(unfold(text)).toContain("\r\nSUMMARY:a\\\\b\\;c\\,d\\ne\\nf\\ngh\ti\r\n");
  });

  it("cannot be used to add a property", () => {
    const text = write(event({ summary: "x\r\nATTENDEE:mailto:a@example.invalid" }));
    expect(text).not.toMatch(/^ATTENDEE/m);
  });
});

describe("daylight saving time", () => {
  it("keeps the Tallinn hours of a booking over 2027-10-31", () => {
    const start = toInstant("2027-10-30", "12:00");
    const end = toInstant("2027-11-01", "12:00");
    const text = write(event({ start, end }));
    // Summer time before the change, winter time after it.
    expect(text).toContain("DTSTART:20271030T090000Z");
    expect(text).toContain("DTEND:20271101T100000Z");

    const parsed = parseBusyIntervals(text, { from: start, to: end });
    if (!parsed.ok) throw new Error(parsed.code);
    expect(toLocal(parsed.intervals[0].start)).toEqual({ date: "2027-10-30", time: "12:00" });
    expect(toLocal(parsed.intervals[0].end)).toEqual({ date: "2027-11-01", time: "12:00" });
  });
});

describe("round trip", () => {
  const window = { from: Date.UTC(2027, 0), to: Date.UTC(2028, 0) };
  const events = [
    event({ summary: `Suur tünn; "Õhtu", ${"pikk nimi ".repeat(20)}` }),
    event({
      uid: "request-2@example.invalid",
      start: asInstant(Date.UTC(2027, 6, 1, 9)),
      end: asInstant(Date.UTC(2027, 6, 2, 9)),
      description: "rida 1\nrida 2",
      tentative: true,
    }),
  ];

  it("reads back the same times and texts", () => {
    const text = write(...events);
    const parsed = parseBusyIntervals(text, window);
    if (!parsed.ok) throw new Error(parsed.code);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.intervals).toEqual(events.map(({ uid, start, end }) => ({ uid, start, end, allDay: false })));

    const read = new ICAL.Component(ICAL.parse(text)).getAllSubcomponents("vevent");
    expect(read.map((e) => e.getFirstPropertyValue("summary"))).toEqual(events.map((e) => e.summary));
    expect(read[1].getFirstPropertyValue("description")).toBe("rida 1\nrida 2");
  });

  it("adds no busy time when the events are the portal's own", () => {
    const own = events.map((e, i) => ({ ...e, uid: `booking-${i}@${PORTAL_UID_DOMAIN}` }));
    expect(parseBusyIntervals(write(...own), window)).toEqual({ ok: true, intervals: [], warnings: [] });
  });
});
