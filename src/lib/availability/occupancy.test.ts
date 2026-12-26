import { describe, expect, it } from "vitest";
import { canInsert, isOccupying } from "./occupancy";
import { overlapCases } from "./overlap-cases";
import { toInstant } from "./tz";
import type { OccupancyItem } from "./types";

const base = {
  unitId: "u1",
  start: toInstant("2027-06-12", "12:00"),
  end: toInstant("2027-06-13", "12:00"),
};
const now = toInstant("2027-06-01", "10:00");

describe("isOccupying", () => {
  it.each(["booking", "block"] as const)("counts a %s", (kind) => {
    expect(isOccupying({ ...base, kind }, now)).toBe(true);
  });

  it("counts a hold until it expires", () => {
    const hold: OccupancyItem = { ...base, kind: "hold", expiresAt: toInstant("2027-06-01", "18:00") };
    expect(isOccupying(hold, now)).toBe(true);
    expect(isOccupying(hold, hold.expiresAt)).toBe(false);
    expect(isOccupying(hold, toInstant("2027-06-01", "19:00"))).toBe(false);
  });
});

describe("canInsert", () => {
  it.each(overlapCases)("$name", ({ unitId, interval, occupancy, now, expected }) => {
    expect(canInsert(unitId, interval, occupancy, now)).toBe(expected);
  });
});
