import { describe, expect, it } from "vitest";
import { localDate } from "./dates";
import { classifyDay } from "./day-class";

const d = localDate;

describe("classifyDay", () => {
  it.each([
    ["2027-06-07", "weekday"], // Monday
    ["2027-06-10", "weekday"], // Thursday
    ["2027-06-11", "weekend"], // Friday
    ["2027-06-12", "weekend"], // Saturday
    ["2027-06-13", "weekend"], // Sunday
    ["2027-06-24", "holiday"], // Jaanipäev, a Thursday
    ["2027-12-25", "holiday"], // Saturday: holiday wins over weekend
    ["2027-03-28", "holiday"], // Easter Sunday
  ] as const)("classifies %s as %s", (date, expected) => {
    expect(classifyDay(d(date))).toBe(expected);
  });

  it("uses the product's weekend days", () => {
    expect(classifyDay(d("2027-06-11"), [6, 0])).toBe("weekday");
    expect(classifyDay(d("2027-06-10"), [4])).toBe("weekend");
    expect(classifyDay(d("2027-06-12"), [])).toBe("weekday");
  });
});
