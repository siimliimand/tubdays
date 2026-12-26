import { describe, expect, it } from "vitest";
import { blockedInterval } from "./intervals";
import type { OccupancyItem, Product, Unit } from "./types";
import { toInstant } from "./tz";
import { assignUnit, freeUnits } from "./units";

const product: Product = {
  deliveryWindow: { from: "12:00", to: "18:00" },
  pickupWindow: { from: "09:00", to: "12:00" },
  bufferBeforeHours: 0,
  bufferAfterHours: 6,
};
const blocked = blockedInterval(product, "2027-06-12", "2027-06-13");
const now = toInstant("2027-06-01", "10:00");

const unit = (id: string, sortOrder: number, active = true): Unit => ({ id, sortOrder, active });
const booked = (unitId: string): OccupancyItem => ({ ...blocked, unitId, kind: "booking" });

describe("freeUnits", () => {
  it("returns free active units by sortOrder, then id", () => {
    const units = [unit("d", 2), unit("c", 1), unit("b", 1), unit("a", 3), unit("off", 0, false), unit("busy", 0)];
    expect(freeUnits(units, blocked, [booked("busy")], now).map((u) => u.id)).toEqual(["b", "c", "d", "a"]);
  });

  it("does not reorder the input", () => {
    const units = [unit("b", 2), unit("a", 1)];
    freeUnits(units, blocked, [], now);
    expect(units.map((u) => u.id)).toEqual(["b", "a"]);
  });
});

describe("assignUnit", () => {
  const units = [unit("u2", 2), unit("u1", 1)];

  it("assigns the second unit when the first is booked", () => {
    expect(assignUnit(units, blocked, [booked("u1")], now)).toEqual({ ok: true, unit: units[0] });
  });

  it("ignores an inactive unit", () => {
    const result = assignUnit([unit("u1", 1), unit("u2", 2, false)], blocked, [booked("u1")], now);
    expect(result).toEqual({ ok: false, code: "NO_UNIT_AVAILABLE" });
  });

  it("reports when there are no units", () => {
    expect(assignUnit([], blocked, [], now)).toEqual({ ok: false, code: "NO_UNIT_AVAILABLE" });
  });

  it("gives the same result for the same inputs", () => {
    expect(assignUnit(units, blocked, [], now)).toEqual(assignUnit(units, blocked, [], now));
  });
});
