import { describe, expect, it } from "vitest";
import { localDate } from "@/lib/pricing";
import { bookingDays } from "./days";

describe("bookingDays", () => {
  it("returns the tub the day after the last rental day", () => {
    expect(bookingDays({ date: localDate("2027-01-30"), until: localDate("2027-01-31") })).toEqual({
      startDate: "2027-01-30",
      endDate: "2027-02-01",
    });
  });

  it("takes one day when there is no last day, and nothing without dates", () => {
    expect(bookingDays({ date: localDate("2027-01-30") })).toEqual({ startDate: "2027-01-30", endDate: "2027-01-31" });
    expect(bookingDays({})).toBeUndefined();
  });
});
