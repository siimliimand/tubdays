import { describe, expect, it } from "vitest";
import { reportPeriod } from "./period";

const at = (iso: string) => reportPeriod(new Date(iso));

describe("reportPeriod", () => {
  it("is the previous month in Tallinn", () => {
    expect(at("2027-07-01T01:00:00Z")).toEqual({
      month: "2027-06",
      from: "2027-05-31T21:00:00.000Z",
      to: "2027-06-30T21:00:00.000Z",
    });
  });

  it("crosses the year and the clock changes", () => {
    expect(at("2027-01-03T01:00:00Z")).toEqual({
      month: "2026-12",
      from: "2026-11-30T22:00:00.000Z",
      to: "2026-12-31T22:00:00.000Z",
    });
    expect(at("2027-04-01T01:00:00Z")).toMatchObject({
      from: "2027-02-28T22:00:00.000Z",
      to: "2027-03-31T21:00:00.000Z",
    });
  });

  it("runs from the 1st to the 7th, by the date in Tallinn", () => {
    expect(at("2027-06-30T20:59:00Z")).toBeNull();
    expect(at("2027-06-30T21:00:00Z")).toMatchObject({ month: "2027-06" });
    expect(at("2027-07-07T01:00:00Z")).toMatchObject({ month: "2027-06" });
    expect(at("2027-07-07T21:00:00Z")).toBeNull();
  });
});
