/**
 * Enum values shared by the schema and validation, and Zod schemas for the JSON parameters that
 * the database can't check itself. Validate with these before writing a row.
 */
import { z } from "zod";
import { COUNTY_CODES, type CountyCode } from "../geo/types";
import type { DeliveryRule } from "../pricing/types";

export const COMPANY_TYPES = ["OU", "FIE", "AS", "MTU", "unknown"] as const;
export const COMPANY_STATUSES = ["unclaimed", "claimed", "hidden", "removed"] as const;
/** Statuses that must never appear on public pages. */
export const NON_PUBLIC_STATUSES = ["hidden", "removed"] as const;
export const DATA_SOURCES = ["public", "company"] as const;
export const PRICE_STATUSES = ["none", "public_from", "confirmed", "bookable"] as const;
export const SOURCE_FIELDS = ["contacts", "location", "service_area", "delivery", "products", "prices"] as const;
export const SERVICE_AREA_TYPES = ["radius", "county", "polygon"] as const;
export const DELIVERY_TYPES = ["free", "fixed", "per_km", "bands"] as const;
export const PRODUCT_TYPES = ["wood_tub", "electric_tub", "jacuzzi", "sauna", "combo", "other"] as const;
export const REFERRAL_TYPES = [
  "view",
  "website_click",
  "phone_reveal",
  "email_click",
  "inquiry",
  "booking_request",
] as const;
export const REFERRAL_CHANNELS = ["portal", "widget", "link", "manual", "api", "ai"] as const;
export const OUTREACH_STATUSES = ["not_contacted", "emailed", "called", "claimed", "declined", "removed"] as const;
export const EXTRA_PRICE_TYPES = ["per_booking", "per_day", "per_unit"] as const;
export const PLACE_TYPES = ["county", "town", "area"] as const;
export { COUNTY_CODES, type CountyCode };

export type CompanyType = (typeof COMPANY_TYPES)[number];
export type ServiceAreaType = (typeof SERVICE_AREA_TYPES)[number];
export type DeliveryType = (typeof DELIVERY_TYPES)[number];
export type ProductType = (typeof PRODUCT_TYPES)[number];
export type SourceField = (typeof SOURCE_FIELDS)[number];

const cents = z.int().nonnegative();
const km = z.number().nonnegative();
const roundTrip = z.boolean().optional();

/** JSON stored in `delivery_rule.params`, per rule type. */
export const deliveryParamsSchemas = {
  free: z.strictObject({ roundTrip }),
  fixed: z.strictObject({ amount: cents, roundTrip }),
  per_km: z.strictObject({ perKm: cents, freeKm: km.optional(), minFee: cents.optional(), roundTrip }),
  bands: z.strictObject({
    bands: z.array(z.strictObject({ toKm: z.number().positive(), fee: cents })).min(1),
    roundTrip,
  }),
} satisfies Record<DeliveryType, z.ZodType>;

export type DeliveryParams = z.infer<(typeof deliveryParamsSchemas)[DeliveryType]>;

const maxKm = z.number().positive().nullable();
const selfPickup = z.boolean();

/** A whole `delivery_rule` row. `type: null` means the fee isn't known. */
export const deliveryRuleSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("free"), params: deliveryParamsSchemas.free, maxKm, selfPickup }),
  z.object({ type: z.literal("fixed"), params: deliveryParamsSchemas.fixed, maxKm, selfPickup }),
  z.object({ type: z.literal("per_km"), params: deliveryParamsSchemas.per_km, maxKm, selfPickup }),
  z.object({ type: z.literal("bands"), params: deliveryParamsSchemas.bands, maxKm, selfPickup }),
  z.object({ type: z.null(), params: z.null(), maxKm, selfPickup }),
]);

export type DeliveryRuleInput = z.infer<typeof deliveryRuleSchema>;

/**
 * Maps a `delivery_rule` row to the pricing engine's shape, or `null` when the fee isn't known.
 * Throws when the stored row is invalid. The return type keeps the two shapes in step.
 */
export function toDeliveryRule(row: {
  id: string;
  type: DeliveryType | null;
  params: unknown;
  maxKm: number | null;
  selfPickup: boolean;
}): DeliveryRule | null {
  const rule = deliveryRuleSchema.parse(row);
  if (rule.type === null) return null;
  const common = { id: row.id, maxKm: rule.maxKm ?? undefined, selfPickup: rule.selfPickup };
  switch (rule.type) {
    case "free":
      return { ...common, ...rule.params, type: rule.type };
    case "fixed":
      return { ...common, ...rule.params, type: rule.type };
    case "per_km":
      return { ...common, ...rule.params, type: rule.type };
    case "bands":
      return { ...common, ...rule.params, type: rule.type };
  }
}

const position = z.tuple([z.number(), z.number()], z.number());
const ring = z.array(position).min(4);
const geoJsonPolygon = z.union([
  z.object({ type: z.literal("Polygon"), coordinates: z.array(ring).min(1) }),
  z.object({ type: z.literal("MultiPolygon"), coordinates: z.array(z.array(ring).min(1)).min(1) }),
]);

const polygonText = z.string().refine((text) => {
  try {
    return geoJsonPolygon.safeParse(JSON.parse(text)).success;
  } catch {
    return false;
  }
}, "Not a GeoJSON Polygon or MultiPolygon");

export const serviceAreaSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("radius"), radiusKm: z.number().positive() }),
  z.object({ type: z.literal("county"), countyCodes: z.array(z.enum(COUNTY_CODES)).min(1) }),
  z.object({ type: z.literal("polygon"), polygon: polygonText }),
]);

export type ServiceAreaInput = z.infer<typeof serviceAreaSchema>;

/** Everything a referral event may contain. Strict, so visitor data can't slip in. */
export const referralEventSchema = z.strictObject({
  companyId: z.string().min(1),
  type: z.enum(REFERRAL_TYPES),
  page: z.string().startsWith("/"),
  channel: z.enum(REFERRAL_CHANNELS).default("portal"),
});

export type ReferralEventInput = z.input<typeof referralEventSchema>;
