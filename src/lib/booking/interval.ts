/**
 * When a booking has the tub. It runs from the delivery window on the first day to the pick-up time on
 * the end date; the end date is exclusive for the price, so a one-day rental on the 12th is picked up
 * on the 13th.
 */
import { blockedInterval, rentalInterval, type LocalDate } from "@/lib/availability";
import { rentalRules } from "@/lib/booking-setup/rules";

export interface RentalTimes {
  deliveryFrom: string;
  deliveryTo: string;
  pickupBy: string;
}

export interface Buffer {
  beforeHours: number;
  afterHours: number;
}

/** UTC epoch ms. `start`–`end` is the rental itself, `blockStart`–`blockEnd` adds the buffers. */
export interface BookingInterval {
  start: number;
  end: number;
  blockStart: number;
  blockEnd: number;
}

/** Throws `RangeError` when the dates are not a rental or a time is not `HH:mm`. */
export function bookingInterval(
  times: RentalTimes,
  buffer: Buffer | null | undefined,
  startDate: string,
  endDate: string,
): BookingInterval {
  if (endDate <= startDate) throw new RangeError(`A rental ends after the day it starts: ${startDate} to ${endDate}`);
  const product = rentalRules(times, buffer);
  const rental = rentalInterval(product, startDate as LocalDate, endDate as LocalDate);
  const blocked = blockedInterval(product, startDate as LocalDate, endDate as LocalDate);
  return { start: rental.start, end: rental.end, blockStart: blocked.start, blockEnd: blocked.end };
}
