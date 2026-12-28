/** What a company still lacks before it can take bookings. Pure: `ready.ts` reads the facts. */
import { diffDays, PRICE_STALE_DAYS, type LocalDate } from "@/lib/pricing";
import { MISSING_PARTS, type MissingPart } from "./types";

export interface ReadinessFacts {
  claimed: boolean;
  /** The admin admitted the company to the pilot. */
  allowed: boolean;
  /** A linked user accepted the current company terms. */
  termsAccepted: boolean;
  /** `active` of a unit is false also when its product is withdrawn. */
  units: readonly { id: string; productId: string; active: boolean }[];
  products: readonly { id: string; active: boolean; rateConfirmedAt: string | null }[];
  delivery: { type: string | null; selfPickup: boolean } | null;
  settings: {
    deliveryFrom: string | null;
    deliveryTo: string | null;
    pickupBy: string | null;
    rentalTerms: string | null;
    cancellationPolicy: string | null;
  } | null;
  /** The units the company's linked calendars are assigned to. */
  feedUnitIds: readonly (string | null)[];
}

export function missingForBooking(facts: ReadinessFacts, today: LocalDate): MissingPart[] {
  const { settings, delivery } = facts;
  const activeUnits = new Set(facts.units.filter((unit) => unit.active).map((unit) => unit.id));
  const withUnit = new Set(facts.units.filter((unit) => unit.active).map((unit) => unit.productId));
  const fresh = (date: string | null) => date !== null && diffDays(date as LocalDate, today) <= PRICE_STALE_DAYS;
  // One product has to have both, so without any unit the rates are judged on their own.
  const rated = facts.products.some((p) => p.active && fresh(p.rateConfirmedAt) && (!withUnit.size || withUnit.has(p.id)));

  const has: Record<MissingPart, boolean> = {
    claimed: facts.claimed,
    allowed: facts.allowed,
    terms: facts.termsAccepted,
    unit: withUnit.size > 0,
    rate: rated,
    // A delivery without a known fee can't be priced.
    fulfilment: Boolean(delivery && (delivery.type !== null || delivery.selfPickup)),
    times: Boolean(settings?.deliveryFrom && settings.deliveryTo && settings.pickupBy),
    texts: Boolean(settings?.rentalTerms && settings.cancellationPolicy),
    calendars: facts.feedUnitIds.every((unitId) => unitId !== null && activeUnits.has(unitId)),
  };
  return MISSING_PARTS.filter((part) => !has[part]);
}
