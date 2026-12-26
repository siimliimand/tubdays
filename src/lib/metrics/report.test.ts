import { describe, expect, it } from "vitest";
import { localDate } from "../pricing/dates";
import { metricDay, reportWeeks, weekStart } from "./days";
import { buildReport, clickRate, type MetricRow } from "./report";

const day = localDate;

describe("metricDay", () => {
  it.each([
    ["2027-06-30T23:30:00Z", "2027-07-01"],
    ["2027-06-30T20:59:00Z", "2027-06-30"],
    // Year end, winter time (UTC+2).
    ["2026-12-31T21:59:00Z", "2026-12-31"],
    ["2026-12-31T22:00:00Z", "2027-01-01"],
    // Summer time starts on 28 March 2027 and ends on 31 October 2027.
    ["2027-03-27T22:00:00Z", "2027-03-28"],
    ["2027-03-28T21:00:00Z", "2027-03-29"],
    ["2027-10-30T21:00:00Z", "2027-10-31"],
    ["2027-10-31T21:30:00Z", "2027-10-31"],
    ["2027-10-31T22:00:00Z", "2027-11-01"],
  ])("puts %s on %s in Tallinn", (instant, expected) => expect(metricDay(new Date(instant))).toBe(expected));
});

describe("weeks", () => {
  it.each([
    ["2027-03-29", "2027-03-29"],
    ["2027-04-04", "2027-03-29"],
    ["2027-01-01", "2026-12-28"],
    ["2027-01-03", "2026-12-28"],
    ["2027-01-04", "2027-01-04"],
  ])("puts %s in the week of %s", (date, monday) => expect(weekStart(day(date))).toBe(monday));

  it("lists twelve Mondays back over a year end", () => {
    const weeks = reportWeeks(day("2027-01-06"));
    expect(weeks).toHaveLength(12);
    expect(weeks.slice(0, 3)).toEqual(["2027-01-04", "2026-12-28", "2026-12-21"]);
    expect(weeks.at(-1)).toBe("2026-10-19");
  });
});

describe("buildReport", () => {
  const today = day("2027-07-14");
  const row = (date: string, metric: string, dimension: string, count: number): MetricRow => ({
    day: day(date),
    metric,
    dimension,
    count,
  });

  it("is all zeros without data", () => {
    const report = buildReport([], today);
    expect(report.weeks).toHaveLength(12);
    expect(report.total.searches).toEqual({ "dated/located": 0, "dated/anywhere": 0, "undated/located": 0 });
    expect(report.total.availability.free).toEqual({ shown: 0, clicks: 0 });
    expect(report.weeks.every((week) => week.companies === undefined)).toBe(true);
  });

  it("sums by week and in total, and leaves older weeks out", () => {
    const report = buildReport(
      [
        row("2027-07-12", "search", "dated/located", 3),
        row("2027-07-14", "search", "dated/located", 2),
        row("2027-07-11", "search", "dated/located", 7),
        row("2027-07-12", "result_shown", "free", 40),
        row("2027-07-05", "result_shown", "free", 60),
        row("2027-07-12", "result_click", "free", 4),
        row("2027-04-25", "search", "dated/located", 99),
        row("2027-07-12", "search", "something/else", 99),
      ],
      today,
    );
    expect(report.weeks.slice(0, 2).map((week) => week.searches["dated/located"])).toEqual([5, 7]);
    expect(report.total.searches["dated/located"]).toBe(12);
    expect(report.weeks[0].availability.free).toEqual({ shown: 40, clicks: 4 });
    expect(report.total.availability.free).toEqual({ shown: 100, clicks: 4 });
  });

  it("takes the latest snapshot of each week instead of adding them", () => {
    const report = buildReport(
      [
        row("2027-07-13", "companies", "listed", 21),
        row("2027-07-12", "companies", "listed", 20),
        row("2027-07-12", "companies", "claimed", 2),
      ],
      today,
    );
    expect(report.weeks[0].companies).toEqual({ listed: 21, claimed: 0, confirmed_prices: 0, calendar_working: 0 });
  });
});

describe("clickRate", () => {
  it("is indicative under 100 shown results", () => {
    expect(clickRate({ shown: 99, clicks: 33 })).toMatchObject({ indicative: true });
    expect(clickRate({ shown: 100, clicks: 25 })).toEqual({ percent: 25, indicative: false });
    expect(clickRate({ shown: 0, clicks: 0 })).toEqual({ percent: 0, indicative: true });
  });
});
