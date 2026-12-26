import { describe, expect, it } from "vitest";
import { addDays, dayOfWeek, diffDays, eachDay, isLocalDate, localDate, parseLocalDate } from "./dates";

const d = localDate;

describe("parsing", () => {
  it("accepts real dates", () => {
    expect(parseLocalDate("2027-06-24")).toBe("2027-06-24");
    expect(isLocalDate("2028-02-29")).toBe(true);
  });

  it.each(["2027-02-29", "2027-04-31", "2027-13-01", "2027-00-10", "2027-6-1", "24.06.2027", "", "2027-06-24T10:00"])(
    "rejects %j",
    (value) => {
      expect(parseLocalDate(value)).toBeNull();
      expect(() => localDate(value)).toThrow(RangeError);
    },
  );
});

describe("arithmetic", () => {
  it.each([
    ["spring forward", "2027-03-27", "2027-03-29"],
    ["fall back", "2027-10-30", "2027-11-01"],
  ])("counts 2 days over the DST weekend (%s)", (_, start, end) => {
    expect(diffDays(d(start), d(end))).toBe(2);
    expect(addDays(d(start), 2)).toBe(end);
    expect(eachDay(d(start), d(end))).toEqual([start, addDays(d(start), 1)]);
  });

  it("handles leap years", () => {
    expect(addDays(d("2028-02-28"), 1)).toBe("2028-02-29");
    expect(addDays(d("2027-02-28"), 1)).toBe("2027-03-01");
    expect(diffDays(d("2028-01-01"), d("2029-01-01"))).toBe(366);
  });

  it("crosses years backwards and forwards", () => {
    expect(addDays(d("2027-12-31"), 1)).toBe("2028-01-01");
    expect(addDays(d("2028-01-01"), -1)).toBe("2027-12-31");
    expect(diffDays(d("2027-06-13"), d("2027-06-12"))).toBe(-1);
  });

  it("returns the day of week", () => {
    expect(dayOfWeek(d("2027-06-13"))).toBe(0);
    expect(dayOfWeek(d("2027-06-12"))).toBe(6);
  });

  it("returns no days for an empty or reversed range", () => {
    expect(eachDay(d("2027-06-12"), d("2027-06-12"))).toEqual([]);
    expect(eachDay(d("2027-06-12"), d("2027-06-10"))).toEqual([]);
  });
});
