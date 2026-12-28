/**
 * When a booking's personal data is erased (docs/05). Name, email, phone, address, notes and the
 * cancel reason go; dates, price and status stay. `keepBookings` (`job.ts`) does it daily.
 */
import type { BookingStatus } from "./types";

export const UNVERIFIED_RETENTION_MS = 24 * 3_600_000;
export const DROPPED_RETENTION_DAYS = 90;
export const RETENTION_MONTHS = 12;

/** Statuses of a booking that did not happen: kept 90 days from the decision. */
export const DROPPED_STATUSES = [
  "declined",
  "expired",
  "cancelled_by_customer",
  "cancelled_by_company",
] as const satisfies readonly BookingStatus[];

export interface RetentionCutoffs {
  /** Unverified rows created before this (ISO) are erased. */
  unverifiedCreatedBefore: string;
  /** Dropped bookings decided before this (ISO) are erased. */
  droppedDecidedBefore: string;
  /** Requests, confirmed and completed bookings whose blocked time ended before this (ms) are erased. */
  endedBefore: number;
}

export function retentionCutoffs(now: Date): RetentionCutoffs {
  const ended = new Date(now);
  ended.setUTCMonth(ended.getUTCMonth() - RETENTION_MONTHS);
  return {
    unverifiedCreatedBefore: new Date(now.getTime() - UNVERIFIED_RETENTION_MS).toISOString(),
    droppedDecidedBefore: new Date(now.getTime() - DROPPED_RETENTION_DAYS * 86_400_000).toISOString(),
    endedBefore: ended.getTime(),
  };
}
