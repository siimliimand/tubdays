/**
 * Copies of values from `@/lib/db/validation` and `@/lib/geo`. Those modules build Zod schemas, so
 * importing them from a client component would ship Zod to the browser. A test keeps them equal.
 */
import type { ProductType } from "@/lib/db/validation";

export const PRODUCT_TYPES = [
  "wood_tub",
  "electric_tub",
  "jacuzzi",
  "sauna",
  "combo",
  "other",
] as const satisfies readonly ProductType[];

export const MIN_QUERY_LENGTH = 4;
export const MIN_MANUAL_QUERY_LENGTH = 3;
