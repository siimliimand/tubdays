import { describe, expect, it } from "vitest";
import { localDate } from "./dates";
import { easterSunday, estonianHolidays, isEstonianHoliday } from "./holidays-ee";

describe.each([
  { year: 2026, goodFriday: "04-03", easter: "04-05", pentecost: "05-24" },
  { year: 2027, goodFriday: "03-26", easter: "03-28", pentecost: "05-16" },
  { year: 2028, goodFriday: "04-14", easter: "04-16", pentecost: "06-04" },
  { year: 2029, goodFriday: "03-30", easter: "04-01", pentecost: "05-20" },
  { year: 2030, goodFriday: "04-19", easter: "04-21", pentecost: "06-09" },
])("holidays in $year", ({ year, goodFriday, easter, pentecost }) => {
  it("calculates Easter Sunday", () => {
    expect(easterSunday(year)).toBe(`${year}-${easter}`);
  });

  it("lists exactly the twelve public holidays", () => {
    const fixed = ["01-01", "02-24", "05-01", "06-23", "06-24", "08-20", "12-24", "12-25", "12-26"];
    const expected = [...fixed, goodFriday, easter, pentecost].map((md) => `${year}-${md}`).sort();
    expect([...estonianHolidays(year)].sort()).toEqual(expected);
  });
});

describe("isEstonianHoliday", () => {
  it("is false for ordinary days, including New Year's Eve and Easter Monday", () => {
    expect(isEstonianHoliday(localDate("2027-12-31"))).toBe(false);
    expect(isEstonianHoliday(localDate("2027-03-29"))).toBe(false);
  });
});
