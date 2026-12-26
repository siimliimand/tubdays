import { toInstant } from "./tz";
import { asInstant, type Interval, type LocalDate, type Product } from "./types";

const HOUR = 3_600_000;

/** From the start of the delivery window to the end of the pick-up window. */
export function rentalInterval(product: Product, startDate: LocalDate, endDate: LocalDate): Interval {
  const start = toInstant(startDate, product.deliveryWindow.from);
  const end = toInstant(endDate, product.pickupWindow.to);
  if (end <= start) throw new RangeError(`Rental must end after it starts: ${startDate} to ${endDate}`);
  return { start, end };
}

/** The rental interval extended by the product's buffers (elapsed hours, not wall-clock hours). */
export function blockedInterval(product: Product, startDate: LocalDate, endDate: LocalDate): Interval {
  const { start, end } = rentalInterval(product, startDate, endDate);
  return {
    start: asInstant(start - product.bufferBeforeHours * HOUR),
    end: asInstant(end + product.bufferAfterHours * HOUR),
  };
}

/** Half-open overlap: intervals that only touch do not overlap. */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}
