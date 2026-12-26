import { describe, expect, it } from "vitest";
import { calendarMonth } from "./calendar";
import { blockedInterval } from "./intervals";
import { addDays, toInstant } from "./tz";
import type { CalendarDay, LocalDate, OccupancyItem, Product, Unit } from "./types";

const product: Product = {
  deliveryWindow: { from: "12:00", to: "18:00" },
  pickupWindow: { from: "09:00", to: "12:00" },
  bufferBeforeHours: 0,
  bufferAfterHours: 0,
};
const units: Unit[] = [
  { id: "u1", sortOrder: 1, active: true },
  { id: "u2", sortOrder: 2, active: true },
];
const now = toInstant("2027-06-01", "10:00");

const rental = (unitId: string, date: LocalDate): OccupancyItem => ({
  ...blockedInterval(product, date, addDays(date, 1)),
  unitId,
  kind: "booking",
});

const statuses = (days: CalendarDay[]) => Object.fromEntries(days.map((day) => [day.date, day.status]));

describe("calendarMonth", () => {
  it("lists every day of the month", () => {
    const june = calendarMonth(product, units, [], "2027-06", now, true);
    expect(june).toHaveLength(30);
    expect(june[0]).toEqual({ date: "2027-06-01", status: "free" });
    expect(june[29]).toEqual({ date: "2027-06-30", status: "free" });
    expect(calendarMonth(product, units, [], "2028-02", now, true)).toHaveLength(29);
    expect(calendarMonth(product, units, [], "2027-12", now, true)).toHaveLength(31);
  });

  it("marks days free, partial and booked", () => {
    const occupancy = [rental("u1", "2027-06-10"), rental("u1", "2027-06-23"), rental("u2", "2027-06-23")];
    const days = statuses(calendarMonth(product, units, occupancy, "2027-06", now, true));
    expect(days["2027-06-09"]).toBe("free"); // ends at 12:00, when the next rental starts
    expect(days["2027-06-10"]).toBe("partial");
    expect(days["2027-06-11"]).toBe("free");
    expect(days["2027-06-23"]).toBe("booked");
  });

  it("also marks the day before an all-day block, as that rental would run into it", () => {
    const block = (unitId: string): OccupancyItem => ({
      unitId,
      kind: "block",
      start: toInstant("2027-06-23", "00:00"),
      end: toInstant("2027-06-24", "00:00"),
    });
    const days = statuses(calendarMonth(product, units, [block("u1"), block("u2")], "2027-06", now, true));
    expect(days["2027-06-21"]).toBe("free");
    expect(days["2027-06-22"]).toBe("booked");
    expect(days["2027-06-23"]).toBe("booked");
    expect(days["2027-06-24"]).toBe("free");
  });

  it("sees occupancy that spills over from the next month", () => {
    const occupancy = [rental("u1", "2027-07-01")];
    const days = statuses(calendarMonth({ ...product, bufferAfterHours: 2 }, units, occupancy, "2027-06", now, true));
    expect(days["2027-06-30"]).toBe("partial");
  });

  it("frees a day when the hold expires", () => {
    const expiresAt = toInstant("2027-06-01", "18:00");
    const hold: OccupancyItem = { ...rental("u1", "2027-06-10"), kind: "hold", expiresAt };
    const at = (time: typeof now) => statuses(calendarMonth(product, units, [hold], "2027-06", time, true));
    expect(at(now)["2027-06-10"]).toBe("partial");
    expect(at(expiresAt)["2027-06-10"]).toBe("free");
  });

  it("does not count inactive units", () => {
    const one: Unit[] = [units[0], { ...units[1], active: false }];
    const days = statuses(calendarMonth(product, one, [rental("u1", "2027-06-10")], "2027-06", now, true));
    expect(days["2027-06-10"]).toBe("booked");
    expect(days["2027-06-12"]).toBe("free");
  });

  it("is unknown without an availability source", () => {
    const days = calendarMonth(product, units, [rental("u1", "2027-06-10")], "2027-06", now, false);
    expect(days).toHaveLength(30);
    expect(days.every((day) => day.status === "unknown")).toBe(true);
  });

  it("rejects an invalid month", () => {
    expect(() => calendarMonth(product, units, [], "2027-13", now, true)).toThrow(RangeError);
  });

  // Speed target from the change's task list.
  it("handles 1,000 occupancy items in under 50 ms", () => {
    const fleet: Unit[] = Array.from({ length: 10 }, (_, i) => ({ id: `u${i}`, sortOrder: i, active: true }));
    const occupancy = Array.from({ length: 1000 }, (_, i) =>
      rental(`u${i % 10}`, addDays("2027-01-01", Math.floor(i / 10) * 3)),
    );
    const started = performance.now();
    calendarMonth(product, fleet, occupancy, "2027-06", now, true);
    expect(performance.now() - started).toBeLessThan(50);
  });
});
