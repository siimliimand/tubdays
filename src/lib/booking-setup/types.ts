import type { Unit } from "@/lib/availability";

/** What can stand between a company and taking bookings. The dashboard lists them in this order. */
export const MISSING_PARTS = [
  "claimed",
  "allowed",
  "terms",
  "unit",
  "rate",
  "fulfilment",
  "times",
  "texts",
  "calendars",
] as const;
export type MissingPart = (typeof MISSING_PARTS)[number];

export interface BookingReadiness {
  missing: MissingPart[];
  /** The company's own switch, whatever is missing. */
  enabled: boolean;
  /** Whether booking is on: switched on and nothing missing. Everything else treats it as off. */
  on: boolean;
}

/** A company's unit. `active` is false also when its product is withdrawn. */
export interface CompanyUnit extends Unit {
  productId: string;
  name: string;
}
