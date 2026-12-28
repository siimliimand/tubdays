import { describe, expect, it } from "vitest";
import type { LocalDate, LocalMonth } from "@/lib/availability";
import { addMonths, dayInterval, monthDays, monthInterval, parseMonth } from "./month";

const HOUR = 3_600_000;
const hours = ({ start, end }: { start: number; end: number }) => (end - start) / HOUR;
const day = (date: string) => dayInterval(date as LocalDate);

describe("month view", () => {
  it("has the Tallinn hours of each day and month", () => {
    expect(hours(day("2027-10-31"))).toBe(25);
    expect(hours(day("2027-03-28"))).toBe(23);
    expect(hours(monthInterval("2027-10" as LocalMonth))).toBe(31 * 24 + 1);
    expect(hours(monthInterval("2027-03" as LocalMonth))).toBe(31 * 24 - 1);
  });

  it("marks only the blocked day, around the end of summer time too", () => {
    const days = monthDays("2027-10" as LocalMonth, [day("2027-10-31")], [day("2027-10-31")]);
    expect(days).toHaveLength(31);
    expect(days.filter((d) => d.state !== "free")).toEqual([{ date: "2027-10-31", state: "blocked" }]);
  });

  it("marks a day taken by something else", () => {
    const days = monthDays("2027-06" as LocalMonth, [], [day("2027-06-12")]);
    expect(days.filter((d) => d.state === "busy").map((d) => d.date)).toEqual(["2027-06-12"]);
  });

  it("moves between months and refuses nonsense", () => {
    expect(addMonths("2027-12" as LocalMonth, 1)).toBe("2028-01");
    expect(addMonths("2027-01" as LocalMonth, -1)).toBe("2026-12");
    expect(parseMonth("2027-06")).toBe("2027-06");
    for (const value of ["2027-13", "1999-01", "x", undefined, ["2027-06"]]) expect(parseMonth(value)).toBeNull();
  });
});
