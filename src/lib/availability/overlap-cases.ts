import { asInstant, type Instant, type Interval, type OccupancyItem } from "./types";

export interface OverlapCase {
  name: string;
  occupancy: OccupancyItem[];
  /** The unit and blocked interval being inserted. */
  unitId: string;
  interval: Interval;
  now: Instant;
  expected: boolean;
}

const HOUR = 3_600_000;
const BASE = Date.UTC(2027, 5, 12, 9);

const at = (hours: number) => asInstant(BASE + hours * HOUR);
const span = (from: number, to: number): Interval => ({ start: at(from), end: at(to) });
const now = at(-48);

const booking = (from: number, to: number, unitId = "u1"): OccupancyItem => ({
  ...span(from, to),
  unitId,
  kind: "booking",
});

const block = (from: number, to: number): OccupancyItem => ({ ...span(from, to), unitId: "u1", kind: "block" });

const hold = (expiresAt: Instant): OccupancyItem => ({ ...span(0, 36), unitId: "u1", kind: "hold", expiresAt });

const insert = (name: string, occupancy: OccupancyItem[], expected: boolean, interval = span(0, 36)): OverlapCase => ({
  name,
  occupancy,
  unitId: "u1",
  interval,
  now,
  expected,
});

/** Shared with database tests: the conditional insert must give the same results as `canInsert`. */
export const overlapCases: OverlapCase[] = [
  insert("empty unit", [], true),
  insert("same interval", [booking(0, 36)], false),
  insert("existing inside new", [booking(12, 24)], false),
  insert("new inside existing", [booking(-12, 48)], false),
  insert("overlaps the start", [booking(-24, 12)], false),
  insert("overlaps the end", [booking(24, 60)], false),
  insert("overlaps by one millisecond", [booking(-24, 1 / HOUR)], false),
  insert("ends exactly when new starts", [booking(-24, 0)], true),
  insert("starts exactly when new ends", [booking(36, 60)], true),
  insert("fits between two bookings", [booking(-24, 0), booking(36, 60)], true),
  insert("well before and after", [booking(-72, -48), booking(72, 96)], true),
  insert("same time on another unit", [booking(0, 36, "u2")], true),
  insert("block", [block(12, 24)], false),
  insert("touching block", [block(36, 48)], true),
  insert("active hold", [hold(at(-40))], false),
  insert("hold expiring one millisecond from now", [hold(asInstant(now + 1))], false),
  insert("hold expiring exactly now", [hold(now)], true),
  insert("expired hold", [hold(at(-49))], true),
  insert("expired hold beside a booking", [hold(at(-49)), booking(12, 24)], false),
];
