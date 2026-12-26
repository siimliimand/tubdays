import { overlaps } from "./intervals";
import type { Instant, Interval, OccupancyItem } from "./types";

/** Bookings and blocks always occupy; a hold only until `expiresAt`. */
export function isOccupying(item: OccupancyItem, now: Instant): boolean {
  return item.kind !== "hold" || item.expiresAt > now;
}

/** The rule the database's conditional insert must implement. */
export function canInsert(
  unitId: string,
  blocked: Interval,
  occupancy: readonly OccupancyItem[],
  now: Instant,
): boolean {
  return !occupancy.some((item) => item.unitId === unitId && isOccupying(item, now) && overlaps(item, blocked));
}
