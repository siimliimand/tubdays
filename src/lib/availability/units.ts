import { canInsert } from "./occupancy";
import type { Instant, Interval, OccupancyItem, Unit } from "./types";

export type Assignment = { ok: true; unit: Unit } | { ok: false; code: "NO_UNIT_AVAILABLE" };

const byPreference = (a: Unit, b: Unit) => a.sortOrder - b.sortOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Active units with nothing occupying the blocked interval, preferred first. `units` are one product's units. */
export function freeUnits(
  units: readonly Unit[],
  blocked: Interval,
  occupancy: readonly OccupancyItem[],
  now: Instant,
): Unit[] {
  return units.filter((unit) => unit.active && canInsert(unit.id, blocked, occupancy, now)).sort(byPreference);
}

/** The free unit with the lowest `sortOrder`, ties broken by id. */
export function assignUnit(
  units: readonly Unit[],
  blocked: Interval,
  occupancy: readonly OccupancyItem[],
  now: Instant,
): Assignment {
  const [unit] = freeUnits(units, blocked, occupancy, now);
  return unit ? { ok: true, unit } : { ok: false, code: "NO_UNIT_AVAILABLE" };
}
