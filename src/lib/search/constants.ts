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

/** Kinds a visitor sees as one. In the URL as `tyyp`, next to the single product types. */
const TYPE_GROUPS = {
  electric: ["electric_tub", "jacuzzi"],
  mobile_sauna: ["sauna", "combo"],
} as const satisfies Record<string, readonly ProductType[]>;

export type SearchType = ProductType | keyof typeof TYPE_GROUPS;

/** What the search offers. Every single type still works in a link. */
export const SEARCH_TYPES = ["wood_tub", "electric", "mobile_sauna", "other"] as const satisfies readonly SearchType[];

const GROUP_KEYS = Object.keys(TYPE_GROUPS) as (keyof typeof TYPE_GROUPS)[];

export function parseSearchType(value: string): SearchType | undefined {
  return [...PRODUCT_TYPES, ...GROUP_KEYS].find((type) => type === value);
}

/** Whether a product is of the asked type or group. Anything is when nothing is asked. */
export function isOfType(type: ProductType | null | undefined, asked: SearchType | undefined): boolean {
  if (!asked) return true;
  const types: readonly ProductType[] = asked in TYPE_GROUPS ? TYPE_GROUPS[asked as keyof typeof TYPE_GROUPS] : [asked as ProductType];
  return type !== null && type !== undefined && types.includes(type);
}
