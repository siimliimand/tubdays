import { describe, expect, it } from "vitest";
import { effectiveStatus, nextStatus, type BookingAction, type BookingTimes } from "./status";
import { BOOKING_STATUSES, type BookingStatus } from "./types";

const NOW = Date.UTC(2027, 5, 1, 12);
const HOUR = 3_600_000;

const booking = (status: BookingStatus, over: Partial<BookingTimes> = {}): BookingTimes => ({
  status,
  expiresAt: NOW + HOUR,
  blockStart: NOW + 48 * HOUR,
  blockEnd: NOW + 72 * HOUR,
  ...over,
});

const ACTIONS: BookingAction[] = [
  "verify",
  "confirm",
  "decline",
  "cancelByCustomer",
  "cancelByCompany",
  "expire",
  "complete",
];

describe("nextStatus", () => {
  it("allows only the listed changes while nothing has run out", () => {
    const allowed = BOOKING_STATUSES.flatMap((status) =>
      ACTIONS.flatMap((action) => {
        const next = nextStatus(booking(status), action, NOW);
        return next ? [`${status} ${action} ${next}`] : [];
      }),
    );
    expect(allowed).toEqual([
      "unverified verify request",
      "request confirm confirmed",
      "request decline declined",
      "request cancelByCustomer cancelled_by_customer",
      "confirmed cancelByCustomer cancelled_by_customer",
      "confirmed cancelByCompany cancelled_by_company",
    ]);
  });

  it("ends a link and a hold exactly at their time", () => {
    for (const action of ["confirm", "decline", "cancelByCustomer"] as const) {
      expect(nextStatus(booking("request", { expiresAt: NOW }), action, NOW)).toBeNull();
    }
    expect(nextStatus(booking("unverified", { expiresAt: NOW }), "verify", NOW)).toBeNull();
    expect(nextStatus(booking("request", { expiresAt: NOW }), "expire", NOW)).toBe("expired");
    expect(nextStatus(booking("request", { expiresAt: NOW + 1 }), "expire", NOW)).toBeNull();
  });

  it("does not let the customer cancel once the blocked time started", () => {
    const started = booking("confirmed", { blockStart: NOW });
    expect(nextStatus(started, "cancelByCustomer", NOW)).toBeNull();
    expect(nextStatus(started, "cancelByCompany", NOW)).toBe("cancelled_by_company");
  });

  it("completes a confirmed booking when its blocked time ends, and no longer cancels it", () => {
    const over = booking("confirmed", { blockStart: NOW - 24 * HOUR, blockEnd: NOW });
    expect(nextStatus(over, "complete", NOW)).toBe("completed");
    expect(nextStatus(over, "cancelByCompany", NOW)).toBeNull();
  });
});

describe("effectiveStatus", () => {
  it("shows what the daily job has not written yet", () => {
    expect(effectiveStatus(booking("request", { expiresAt: NOW - 1 }), NOW)).toBe("expired");
    expect(effectiveStatus(booking("confirmed", { blockEnd: NOW - 1 }), NOW)).toBe("completed");
    expect(effectiveStatus(booking("request"), NOW)).toBe("request");
    expect(effectiveStatus(booking("declined", { expiresAt: NOW - 1 }), NOW)).toBe("declined");
  });
});
