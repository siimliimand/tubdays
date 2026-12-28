import { describe, expect, it } from "vitest";
import { bookingInterval } from "./interval";

const TIMES = { deliveryFrom: "12:00", deliveryTo: "18:00", pickupBy: "12:00" };
const HOUR = 3_600_000;
const at = (iso: string) => Date.parse(iso);

describe("bookingInterval", () => {
  it("runs from the first delivery hour to the pick-up time on the end date", () => {
    expect(bookingInterval(TIMES, { beforeHours: 2, afterHours: 4 }, "2027-06-12", "2027-06-13")).toEqual({
      start: at("2027-06-12T09:00:00Z"),
      end: at("2027-06-13T09:00:00Z"),
      blockStart: at("2027-06-12T07:00:00Z"),
      blockEnd: at("2027-06-13T13:00:00Z"),
    });
  });

  it("counts buffers as elapsed hours across the start of summer time", () => {
    const { start, end, blockStart, blockEnd } = bookingInterval(
      { ...TIMES, deliveryFrom: "02:00" },
      { beforeHours: 24, afterHours: 24 },
      "2027-03-28",
      "2027-03-29",
    );
    expect(start - blockStart).toBe(24 * HOUR);
    expect(blockEnd - end).toBe(24 * HOUR);
    // 2027-03-28 loses an hour: 02:00 (+2) to 12:00 (+3) the next day is 33 hours.
    expect(end - start).toBe(33 * HOUR);
  });

  it("needs a day between start and end", () => {
    expect(() => bookingInterval(TIMES, null, "2027-06-12", "2027-06-12")).toThrow(RangeError);
  });
});
