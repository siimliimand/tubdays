/** UTC epoch milliseconds. */
export type Instant = number & { readonly __brand: "Instant" };

export const asInstant = (epochMs: number) => epochMs as Instant;

/** `YYYY-MM-DD`, a calendar date in Europe/Tallinn. */
export type LocalDate = `${number}-${number}-${number}`;

/** `HH:mm` (00:00–23:59), a wall-clock time in Europe/Tallinn. */
export type LocalTime = `${number}:${number}`;

/** `YYYY-MM`. */
export type LocalMonth = `${number}-${number}`;

/** Half-open: `start` is included, `end` is not. */
export interface Interval {
  start: Instant;
  end: Instant;
}

export interface TimeWindow {
  from: LocalTime;
  to: LocalTime;
}

export interface Product {
  deliveryWindow: TimeWindow;
  pickupWindow: TimeWindow;
  bufferBeforeHours: number;
  bufferAfterHours: number;
}

export interface Unit {
  id: string;
  sortOrder: number;
  active: boolean;
}

/**
 * Something that may occupy a unit. `start`/`end` is the blocked interval,
 * so buffers of bookings and holds are already included.
 */
export type OccupancyItem = Interval & { unitId: string } & (
    | { kind: "booking" | "block" }
    /** A booking request that holds the unit until `expiresAt`. */
    | { kind: "hold"; expiresAt: Instant }
  );

export type DayStatus = "free" | "partial" | "booked" | "unknown";

export interface CalendarDay {
  date: LocalDate;
  status: DayStatus;
}
