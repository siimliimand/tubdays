/** Which confirmed bookings clash with a company's own calendar. */
import { overlaps } from "../availability/intervals";
import type { Interval } from "../availability/types";

export interface ConfirmedRental extends Interval {
  bookingId: string;
  unitId: string;
}

/** Busy time from the calendar feed of a unit. */
export type UnitBusy = Interval & { unitId: string };

/**
 * The bookings whose rental interval (without buffers) overlaps busy time of their own unit.
 * A rental that has ended is left alone.
 */
export function conflictingBookings(
  rentals: readonly ConfirmedRental[],
  busy: readonly UnitBusy[],
  now: number,
): string[] {
  const busyOf = Map.groupBy(busy, (item) => item.unitId);
  return rentals
    .filter((rental) => rental.end > now && busyOf.get(rental.unitId)?.some((item) => overlaps(rental, item)))
    .map((rental) => rental.bookingId);
}
