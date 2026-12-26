import { describe, expect, it } from "vitest";
import { addDays, toInstant, toLocal } from "./tz";
import { asInstant, type LocalDate, type LocalTime } from "./types";

const HOUR = 3_600_000;

const iso = (date: LocalDate, time: LocalTime) => new Date(toInstant(date, time)).toISOString();
const local = (utc: string) => toLocal(asInstant(Date.parse(utc)));

describe("toInstant", () => {
  it("uses UTC+3 in summer", () => {
    expect(iso("2027-06-12", "12:00")).toBe("2027-06-12T09:00:00.000Z");
  });

  it("uses UTC+2 in winter", () => {
    expect(iso("2027-12-18", "12:00")).toBe("2027-12-18T10:00:00.000Z");
  });

  it("maps a skipped time to the first instant after the gap", () => {
    expect(iso("2027-03-28", "03:30")).toBe("2027-03-28T01:00:00.000Z");
    expect(local("2027-03-28T01:00:00Z")).toEqual({ date: "2027-03-28", time: "04:00" });
  });

  it("handles midnight and the turn of the year", () => {
    expect(iso("2027-06-12", "00:00")).toBe("2027-06-11T21:00:00.000Z");
    expect(iso("2028-01-01", "00:00")).toBe("2027-12-31T22:00:00.000Z");
    expect(iso("2028-02-29", "23:59")).toBe("2028-02-29T21:59:00.000Z");
    expect(local("2027-12-31T22:00:00Z")).toEqual({ date: "2028-01-01", time: "00:00" });
  });

  it.each([
    ["2027-02-29", "12:00"],
    ["2027-13-01", "12:00"],
    ["2027-6-1", "12:00"],
    ["2027-06-12", "24:00"],
    ["2027-06-12", "12:60"],
    ["2027-06-12", "9:00"],
  ] as [LocalDate, LocalTime][])("rejects %s %s", (date, time) => {
    expect(() => toInstant(date, time)).toThrow(RangeError);
  });
});

// Clocks change at 01:00 UTC on the last Sunday of March and of October.
describe.each(["2026-03-29", "2027-03-28", "2028-03-26", "2029-03-25", "2030-03-31"] as LocalDate[])(
  "spring forward %s",
  (date) => {
    const change = Date.parse(`${date}T01:00:00Z`);

    it("skips 03:00–04:00", () => {
      expect(toInstant(date, "02:59")).toBe(change - 60_000);
      expect(toInstant(date, "03:00")).toBe(change);
      expect(toInstant(date, "03:59")).toBe(change);
      expect(toInstant(date, "04:00")).toBe(change);
      expect(toInstant(date, "04:01")).toBe(change + 60_000);
      expect(toLocal(asInstant(change - 60_000))).toEqual({ date, time: "02:59" });
      expect(toLocal(asInstant(change))).toEqual({ date, time: "04:00" });
    });
  },
);

describe.each(["2026-10-25", "2027-10-31", "2028-10-29", "2029-10-28", "2030-10-27"] as LocalDate[])(
  "fall back %s",
  (date) => {
    const change = Date.parse(`${date}T01:00:00Z`);

    it("maps the repeated hour to the earlier instant", () => {
      expect(toInstant(date, "02:59")).toBe(change - HOUR - 60_000);
      expect(toInstant(date, "03:00")).toBe(change - HOUR);
      expect(toInstant(date, "03:30")).toBe(change - HOUR / 2);
      expect(toInstant(date, "04:00")).toBe(change + HOUR);
      expect(toLocal(asInstant(change - HOUR / 2))).toEqual({ date, time: "03:30" });
      expect(toLocal(asInstant(change + HOUR / 2))).toEqual({ date, time: "03:30" });
    });
  },
);

describe("round trip", () => {
  it("returns every half hour of 2026–2030, except the second pass of a repeated hour", () => {
    const failures: string[] = [];
    let repeated = 0;
    for (let ms = Date.UTC(2026, 0, 1); ms < Date.UTC(2031, 0, 1); ms += HOUR / 2) {
      const { date, time } = toLocal(asInstant(ms));
      const back = toInstant(date, time);
      if (back === ms - HOUR) repeated += 1;
      else if (back !== ms) failures.push(new Date(ms).toISOString());
    }
    expect(failures).toEqual([]);
    expect(repeated).toBe(10); // two half hours in each of five autumns
  }, 30_000); // about 2 s locally; leave room for slow CI machines
});

describe("addDays", () => {
  it("crosses months, years, leap days and clock changes", () => {
    expect(addDays("2027-06-30", 1)).toBe("2027-07-01");
    expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });
});
