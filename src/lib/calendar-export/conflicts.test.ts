import { describe, expect, it } from "vitest";
import { asInstant } from "../availability/types";
import { conflictingBookings, type ConfirmedRental, type UnitBusy } from "./conflicts";

const HOUR = 3_600_000;
const NOW = Date.UTC(2027, 5, 1);

const at = (hours: number) => asInstant(NOW + hours * HOUR);

const rental = (from: number, to: number, bookingId = "b1", unitId = "u1"): ConfirmedRental => ({
  bookingId,
  unitId,
  start: at(from),
  end: at(to),
});

const busy = (from: number, to: number, unitId = "u1"): UnitBusy => ({ unitId, start: at(from), end: at(to) });

const clash = (item: UnitBusy) => conflictingBookings([rental(24, 48)], [item], NOW);

describe("conflictingBookings", () => {
  it.each([
    ["overlaps the start", busy(20, 25)],
    ["overlaps the end", busy(47, 60)],
    ["is inside the rental", busy(30, 31)],
    ["covers the rental", busy(0, 72)],
    ["is exactly the rental", busy(24, 48)],
  ])("flags an event that %s", (_, item) => {
    expect(clash(item)).toEqual(["b1"]);
  });

  it.each([
    ["ends when the rental starts", busy(20, 24)],
    ["starts when the rental ends", busy(48, 50)],
    ["is in another unit's calendar", busy(30, 31, "u2")],
  ])("does not flag an event that %s", (_, item) => {
    expect(clash(item)).toEqual([]);
  });

  it("leaves a rental that has ended alone, and keeps one that is under way", () => {
    const rentals = [rental(-48, -24, "ended"), rental(-48, 0, "just-ended"), rental(-1, 24, "under-way")];
    expect(conflictingBookings(rentals, [busy(-72, 72)], NOW)).toEqual(["under-way"]);
  });

  it("names a booking once however many events overlap it", () => {
    const rentals = [rental(24, 48), rental(96, 120, "b2"), rental(24, 48, "b3", "u2")];
    expect(conflictingBookings(rentals, [busy(25, 26), busy(30, 31), busy(100, 101)], NOW)).toEqual(["b1", "b2"]);
  });

  it("finds nothing without calendars", () => {
    expect(conflictingBookings([rental(24, 48)], [], NOW)).toEqual([]);
  });
});
