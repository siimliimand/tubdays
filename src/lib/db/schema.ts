/**
 * D1 schema of the portal (docs/04 §4.5). After changing it, generate a migration with
 * `npm run db:generate` and review the SQL.
 *
 * Money is integer euro cents. `createdAt`/`updatedAt` are ISO-8601 UTC timestamps; `collectedAt`,
 * `checkedAt`, `lastCheckedAt` and `lastContactAt` are `YYYY-MM-DD` dates.
 */
import { sql, type SQL } from "drizzle-orm";
import { check, index, integer, real, sqliteTable, text, uniqueIndex, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import {
  COMPANY_STATUSES,
  COMPANY_TYPES,
  DATA_SOURCES,
  DELIVERY_TYPES,
  OUTREACH_STATUSES,
  PLACE_TYPES,
  PRICE_STATUSES,
  PRODUCT_TYPES,
  REFERRAL_CHANNELS,
  REFERRAL_TYPES,
  SERVICE_AREA_TYPES,
  SOURCE_FIELDS,
  type CountyCode,
  type DeliveryParams,
} from "./validation";

/** `pending` until the send is over; `suppressed` when there was no one to send to outside production. */
export const INQUIRY_STATUSES = ["pending", "sent", "failed", "suppressed"] as const;

/**
 * A column inside a CHECK constraint. Unqualified on purpose: drizzle-kit rebuilds tables under a
 * temporary name, where `"company"."type"` would not resolve.
 */
const col = (column: AnySQLiteColumn): SQL => sql`${sql.identifier(column.name)}`;

/** `column in ('a', 'b')` for a CHECK constraint. Only for the constant enum lists above. */
function oneOf(column: AnySQLiteColumn, values: readonly string[]): SQL {
  return sql`${col(column)} in (${sql.raw(values.map((value) => `'${value}'`).join(", "))})`;
}

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

export const company = sqliteTable(
  "company",
  {
    id: id(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    legalName: text("legal_name"),
    registryCode: text("registry_code"),
    type: text("type", { enum: COMPANY_TYPES }).notNull().default("unknown"),
    description: text("description"),
    website: text("website"),
    email: text("email"),
    phone: text("phone"),
    facebook: text("facebook"),
    instagram: text("instagram"),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    address: text("address"),
    status: text("status", { enum: COMPANY_STATUSES }).notNull().default("unclaimed"),
    dataSource: text("data_source", { enum: DATA_SOURCES }).notNull().default("public"),
    priceStatus: text("price_status", { enum: PRICE_STATUSES }).notNull().default("none"),
    lastCheckedAt: text("last_checked_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("company_slug_unique").on(t.slug),
    index("company_lat_lng_idx").on(t.lat, t.lng),
    index("company_status_idx").on(t.status),
    check("company_type_check", oneOf(t.type, COMPANY_TYPES)),
    check("company_status_check", oneOf(t.status, COMPANY_STATUSES)),
    check("company_data_source_check", oneOf(t.dataSource, DATA_SOURCES)),
    check("company_price_status_check", oneOf(t.priceStatus, PRICE_STATUSES)),
    check("company_registry_code_check", sql`${col(t.registryCode)} glob ${sql.raw(`'${"[0-9]".repeat(8)}'`)}`),
    check("company_lat_check", sql`${col(t.lat)} between -90 and 90`),
    check("company_lng_check", sql`${col(t.lng)} between -180 and 180`),
  ],
);

const companyId = () =>
  text("company_id")
    .notNull()
    .references(() => company.id, { onDelete: "cascade" });

/** Where each publicly collected fact group came from. */
export const companySource = sqliteTable(
  "company_source",
  {
    id: id(),
    companyId: companyId(),
    field: text("field", { enum: SOURCE_FIELDS }).notNull(),
    sourceUrl: text("source_url").notNull(),
    collectedAt: text("collected_at").notNull(),
  },
  (t) => [
    uniqueIndex("company_source_unique").on(t.companyId, t.field, t.sourceUrl),
    check("company_source_field_check", oneOf(t.field, SOURCE_FIELDS)),
  ],
);

export const serviceArea = sqliteTable(
  "service_area",
  {
    id: id(),
    companyId: companyId(),
    type: text("type", { enum: SERVICE_AREA_TYPES }).notNull(),
    radiusKm: real("radius_km"),
    countyCodes: text("county_codes", { mode: "json" }).$type<CountyCode[]>(),
    /** GeoJSON Polygon or MultiPolygon. */
    polygon: text("polygon"),
  },
  (t) => [
    index("service_area_company_idx").on(t.companyId),
    check("service_area_type_check", oneOf(t.type, SERVICE_AREA_TYPES)),
    check(
      "service_area_value_check",
      sql`(${col(t.type)} = 'radius' and ${col(t.radiusKm)} is not null and ${col(t.radiusKm)} > 0)
        or (${col(t.type)} = 'county' and ${col(t.countyCodes)} is not null and json_valid(${col(t.countyCodes)}))
        or (${col(t.type)} = 'polygon' and ${col(t.polygon)} is not null and json_valid(${col(t.polygon)}))`,
    ),
  ],
);

export const deliveryRule = sqliteTable(
  "delivery_rule",
  {
    id: id(),
    companyId: companyId(),
    /** `null` when the fee isn't known; `selfPickup` and `maxKm` may still be. */
    type: text("type", { enum: DELIVERY_TYPES }),
    params: text("params", { mode: "json" }).$type<DeliveryParams>(),
    maxKm: real("max_km"),
    selfPickup: integer("self_pickup", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    uniqueIndex("delivery_rule_company_unique").on(t.companyId),
    check("delivery_rule_type_check", oneOf(t.type, DELIVERY_TYPES)),
    check(
      "delivery_rule_params_check",
      sql`(${col(t.type)} is null) = (${col(t.params)} is null) and (${col(t.params)} is null or json_valid(${col(t.params)}))`,
    ),
  ],
);

export const product = sqliteTable(
  "product",
  {
    id: id(),
    companyId: companyId(),
    type: text("type", { enum: PRODUCT_TYPES }).notNull(),
    name: text("name").notNull(),
    capacityPersons: integer("capacity_persons"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    index("product_company_idx").on(t.companyId),
    check("product_type_check", oneOf(t.type, PRODUCT_TYPES)),
  ],
);

/** A "from" price published by the company, per product or (without `productId`) company-wide. */
export const publicPrice = sqliteTable(
  "public_price",
  {
    id: id(),
    companyId: companyId(),
    productId: text("product_id").references(() => product.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    sourceUrl: text("source_url").notNull(),
    checkedAt: text("checked_at").notNull(),
    note: text("note"),
  },
  (t) => [
    index("public_price_company_idx").on(t.companyId),
    check("public_price_amount_check", sql`${col(t.amount)} > 0`),
  ],
);

/**
 * Referral statistics. Deliberately holds nothing about the visitor: no IP address, user agent,
 * cookie or any other identifier. Don't add columns here (docs/05).
 */
export const referralEvent = sqliteTable(
  "referral_event",
  {
    companyId: companyId(),
    type: text("type", { enum: REFERRAL_TYPES }).notNull(),
    page: text("page").notNull(),
    channel: text("channel", { enum: REFERRAL_CHANNELS }).notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("referral_event_company_created_idx").on(t.companyId, t.createdAt),
    check("referral_event_type_check", oneOf(t.type, REFERRAL_TYPES)),
    check("referral_event_channel_check", oneOf(t.channel, REFERRAL_CHANNELS)),
  ],
);

export const outreach = sqliteTable(
  "outreach",
  {
    companyId: companyId().primaryKey(),
    status: text("status", { enum: OUTREACH_STATUSES }).notNull().default("not_contacted"),
    lastContactAt: text("last_contact_at"),
    channel: text("channel"),
    notes: text("notes"),
    /** The company objected to being contacted. */
    doNotContact: integer("do_not_contact", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [check("outreach_status_check", oneOf(t.status, OUTREACH_STATUSES))],
);

export const place = sqliteTable(
  "place",
  {
    id: id(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    type: text("type", { enum: PLACE_TYPES }).notNull(),
    countyCode: text("county_code").notNull(),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    geojson: text("geojson"),
    contentMd: text("content_md"),
  },
  (t) => [
    uniqueIndex("place_slug_unique").on(t.slug),
    index("place_type_idx").on(t.type),
    check("place_type_check", oneOf(t.type, PLACE_TYPES)),
  ],
);

/** A customer's request to one company. Personal data: deleted after 12 months (docs/05). */
export const inquiry = sqliteTable(
  "inquiry",
  {
    id: id(),
    companyId: companyId(),
    dateFrom: text("date_from").notNull(),
    dateTo: text("date_to").notNull(),
    place: text("place").notNull(),
    productType: text("product_type", { enum: PRODUCT_TYPES }),
    people: integer("people"),
    message: text("message"),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    status: text("status", { enum: INQUIRY_STATUSES }).notNull().default("pending"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("inquiry_created_idx").on(t.createdAt),
    index("inquiry_company_idx").on(t.companyId),
    check("inquiry_status_check", oneOf(t.status, INQUIRY_STATUSES)),
    check("inquiry_product_type_check", oneOf(t.productType, PRODUCT_TYPES)),
    check("inquiry_dates_check", sql`${col(t.dateTo)} >= ${col(t.dateFrom)}`),
  ],
);
