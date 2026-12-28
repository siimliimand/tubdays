/**
 * D1 schema of the portal (docs/04 §4.5). After changing it, generate a migration with
 * `npm run db:generate` and review the SQL.
 *
 * Money is integer euro cents. `createdAt`/`updatedAt` are ISO-8601 UTC timestamps; `collectedAt`,
 * `checkedAt`, `lastCheckedAt` and `lastContactAt` are `YYYY-MM-DD` dates.
 */
import { sql, type SQL } from "drizzle-orm";
import { check, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import {
  COMPANY_STATUSES,
  COMPANY_TYPES,
  DATA_SOURCES,
  DELIVERY_TYPES,
  EXTRA_PRICE_TYPES,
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
import { BOOKING_CHANNELS, BOOKING_STATUSES, FULFILMENTS } from "../booking/types";
import type { PriceSnapshot, TermsSnapshot } from "../booking/types";

/** `pending` until the send is over; `suppressed` when there was no one to send to outside production. */
export const INQUIRY_STATUSES = ["pending", "sent", "failed", "suppressed"] as const;

/** `code` and `manual` claim a company; `removal` asks for its page to be taken down. */
export const CLAIM_KINDS = ["code", "manual", "removal"] as const;
export const CLAIM_STATUSES = ["pending", "approved", "rejected"] as const;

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

/** Someone who may log in to a company's dashboard. The address is stored in lower case. */
export const accountUser = sqliteTable(
  "account_user",
  {
    id: id(),
    email: text("email").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("account_user_email_unique").on(t.email)],
);

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => accountUser.id, { onDelete: "cascade" });

/** Which user may edit which company, and which company terms they accepted. */
export const companyUser = sqliteTable(
  "company_user",
  {
    companyId: companyId(),
    userId: userId(),
    /** `null` until accepted; nothing can be edited before that. */
    termsVersion: text("terms_version"),
    termsAcceptedAt: text("terms_accepted_at"),
    createdAt: text("created_at").notNull(),
    /** Whether this user gets the company's monthly statistics email. */
    statsEmail: integer("stats_email", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    primaryKey({ columns: [t.companyId, t.userId] }),
    index("company_user_user_idx").on(t.userId),
    check("company_user_terms_check", sql`(${col(t.termsVersion)} is null) = (${col(t.termsAcceptedAt)} is null)`),
  ],
);

/** An emailed login link, deleted when used. Only the SHA-256 of its token is stored. Never backed up. */
export const loginToken = sqliteTable(
  "login_token",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: userId(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("login_token_user_idx").on(t.userId)],
);

/** A logged-in browser. Only the SHA-256 of the cookie's value is stored. Never backed up. */
export const session = sqliteTable(
  "session",
  {
    idHash: text("id_hash").primaryKey(),
    userId: userId(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

/**
 * A claim by emailed code, a claim the admin checks by hand, or a removal request. Holds personal
 * data: see `src/lib/account/cleanup.ts` for how long.
 */
export const claimRequest = sqliteTable(
  "claim_request",
  {
    id: id(),
    companyId: companyId(),
    kind: text("kind", { enum: CLAIM_KINDS }).notNull(),
    status: text("status", { enum: CLAIM_STATUSES }).notNull().default("pending"),
    /** For `code` the listed company address the code went to. */
    email: text("email"),
    name: text("name"),
    phone: text("phone"),
    message: text("message"),
    /** Who asked for removal. */
    userId: text("user_id").references(() => accountUser.id, { onDelete: "set null" }),
    /** For `code`: hashes of the code and of the cookie of the browser that asked. */
    codeHash: text("code_hash"),
    browserHash: text("browser_hash"),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: text("expires_at"),
    /** For `code`: the company terms accepted when the code was asked for. */
    termsVersion: text("terms_version"),
    createdAt: text("created_at").notNull(),
    decidedAt: text("decided_at"),
  },
  (t) => [
    index("claim_request_company_created_idx").on(t.companyId, t.createdAt),
    index("claim_request_status_idx").on(t.status, t.kind),
    check("claim_request_kind_check", oneOf(t.kind, CLAIM_KINDS)),
    check("claim_request_status_check", oneOf(t.status, CLAIM_STATUSES)),
  ],
);

/** Who changed what on a claimed company, with the values from before, so that they can be restored. */
export const companyAudit = sqliteTable(
  "company_audit",
  {
    id: id(),
    companyId: companyId(),
    userId: text("user_id").references(() => accountUser.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    previous: text("previous", { mode: "json" }).$type<unknown>(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("company_audit_company_idx").on(t.companyId, t.createdAt)],
);

/** A physical tub or sauna of a product, which one booking at a time can take. */
export const unit = sqliteTable(
  "unit",
  {
    id: id(),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [index("unit_product_idx").on(t.productId)],
);

/**
 * Time the company itself closed a unit, half-open, in UTC epoch ms. The note may name a person: it is
 * never public and goes with the block, which is purged 12 months after its end.
 */
export const block = sqliteTable(
  "block",
  {
    id: id(),
    unitId: text("unit_id")
      .notNull()
      .references(() => unit.id, { onDelete: "cascade" }),
    start: integer("block_start_ms").notNull(),
    end: integer("block_end_ms").notNull(),
    note: text("note"),
  },
  (t) => [
    index("block_unit_start_idx").on(t.unitId, t.start),
    index("block_end_idx").on(t.end),
    check("block_order_check", sql`${col(t.end)} > ${col(t.start)}`),
  ],
);

/** How a company takes bookings. See `src/lib/booking-setup/`. */
export const bookingSettings = sqliteTable("booking_settings", {
  companyId: companyId().primaryKey(),
  /** Set by the admin: the company is in the pilot. */
  allowed: integer("allowed", { mode: "boolean" }).notNull().default(false),
  /** Set by the company. Booking is on only while nothing is missing as well (`bookingReady`). */
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(false),
  /** `HH:mm` in Europe/Tallinn: the delivery window on the first day and the pick-up time on the end date. */
  deliveryFrom: text("delivery_from"),
  deliveryTo: text("delivery_to"),
  pickupBy: text("pickup_by"),
  rentalTerms: text("rental_terms"),
  cancellationPolicy: text("cancellation_policy"),
  updatedAt: text("updated_at").notNull(),
});

/** Time a product needs free before and after a rental, in elapsed hours. No row means none. */
export const productBuffer = sqliteTable(
  "product_buffer",
  {
    productId: text("product_id")
      .primaryKey()
      .references(() => product.id, { onDelete: "cascade" }),
    beforeHours: integer("before_hours").notNull().default(0),
    afterHours: integer("after_hours").notNull().default(0),
  },
  (t) => [
    check(
      "product_buffer_hours_check",
      sql`${col(t.beforeHours)} between 0 and 72 and ${col(t.afterHours)} between 0 and 72`,
    ),
  ],
);

/**
 * A calendar a claimed company linked: one feed is one unit (tub), and a company with units says which.
 * The link is a secret, so it is stored encrypted (`src/lib/calendar/crypto.ts`); only its host is ever shown again.
 */
export const calendarFeed = sqliteTable(
  "calendar_feed",
  {
    id: id(),
    companyId: companyId(),
    urlEncrypted: text("url_encrypted").notNull(),
    urlHost: text("url_host").notNull(),
    label: text("label").notNull(),
    productType: text("product_type", { enum: PRODUCT_TYPES }),
    unitId: text("unit_id").references(() => unit.id, { onDelete: "set null" }),
    allDayOnly: integer("all_day_only", { mode: "boolean" }).notNull().default(false),
    includeKeywords: text("include_keywords", { mode: "json" }).$type<string[]>().notNull().default([]),
    excludeKeywords: text("exclude_keywords", { mode: "json" }).$type<string[]>().notNull().default([]),
    /** Bumped by every edit, so that a sync which read the old settings writes nothing. */
    version: integer("version").notNull().default(0),
    etag: text("etag"),
    lastModified: text("last_modified"),
    lastAttemptAt: text("last_attempt_at"),
    lastSuccessAt: text("last_success_at"),
    errorCode: text("error_code"),
    /** The last read could not expand everything, so free time can't be trusted. */
    hasWarnings: integer("has_warnings", { mode: "boolean" }).notNull().default(false),
    /** The Tallinn days the busy times were read for, `[from, until)`. */
    windowFrom: text("window_from"),
    windowUntil: text("window_until"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("calendar_feed_company_idx").on(t.companyId),
    index("calendar_feed_attempt_idx").on(t.lastAttemptAt),
    check("calendar_feed_product_type_check", oneOf(t.productType, PRODUCT_TYPES)),
  ],
);

/** A busy time of a feed, half-open, in UTC epoch ms. Event titles are never stored. */
export const busyInterval = sqliteTable(
  "busy_interval",
  {
    feedId: text("feed_id")
      .notNull()
      .references(() => calendarFeed.id, { onDelete: "cascade" }),
    start: integer("start_ms").notNull(),
    end: integer("end_ms").notNull(),
  },
  (t) => [
    index("busy_interval_feed_start_idx").on(t.feedId, t.start),
    check("busy_interval_order_check", sql`${col(t.end)} > ${col(t.start)}`),
  ],
);

/**
 * A photo a company uploaded. The files are in R2 (`src/lib/photos/files.ts`); a deleted company
 * takes its rows with it, and the daily cleanup then takes the files.
 */
export const companyPhoto = sqliteTable(
  "company_photo",
  {
    id: id(),
    companyId: companyId(),
    /** Pages show the lowest first. */
    position: integer("position").notNull(),
    /** Bytes of the stored files together. */
    size: integer("size").notNull(),
    uploadedBy: text("uploaded_by").references(() => accountUser.id, { onDelete: "set null" }),
    /** When the uploader confirmed the right to publish this photo. */
    rightsConfirmedAt: text("rights_confirmed_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("company_photo_company_idx").on(t.companyId, t.position)],
);

/** A monthly statistics email that was sent, so that it is not sent twice. */
export const statsEmailLog = sqliteTable(
  "stats_email",
  {
    companyId: companyId(),
    userId: userId(),
    /** `YYYY-MM`, the month the counts are from. */
    month: text("month").notNull(),
    sentAt: text("sent_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.userId, t.month] })],
);

/**
 * A product's day prices that a claimed company confirmed to include every mandatory fee. Cents with
 * VAT. Ignored once the company is no longer claimed.
 */
export const productRate = sqliteTable(
  "product_rate",
  {
    productId: text("product_id")
      .primaryKey()
      .references(() => product.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    weekend: integer("weekend"),
    holiday: integer("holiday"),
    extraDay: integer("extra_day"),
    minDays: integer("min_days"),
    /** `YYYY-MM-DD`. */
    confirmedAt: text("confirmed_at").notNull(),
  },
  (t) => [
    check(
      "product_rate_price_check",
      sql`${col(t.weekday)} > 0 and coalesce(${col(t.weekend)}, 1) > 0
        and coalesce(${col(t.holiday)}, 1) > 0 and coalesce(${col(t.extraDay)}, 1) > 0`,
    ),
    check("product_rate_min_days_check", sql`${col(t.minDays)} between 1 and 14`),
  ],
);

/** Something a company charges for besides the rental and delivery. `name` is the company's own. */
export const extra = sqliteTable(
  "extra",
  {
    id: id(),
    companyId: companyId(),
    name: text("name").notNull(),
    priceType: text("price_type", { enum: EXTRA_PRICE_TYPES }).notNull(),
    price: integer("price").notNull(),
    mandatory: integer("mandatory", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    index("extra_company_idx").on(t.companyId),
    check("extra_price_type_check", oneOf(t.priceType, EXTRA_PRICE_TYPES)),
    check("extra_price_check", sql`${col(t.price)} > 0`),
  ],
);

/** What a company was reminded of by email. See `src/lib/reminders/`. */
export const REMINDER_KINDS = ["price_warning", "price_hidden", "calendar"] as const;

/** A reminder that was sent, so that it is not sent twice. Ids and dates only, no addresses. */
export const companyReminder = sqliteTable(
  "company_reminder",
  {
    companyId: companyId(),
    kind: text("kind", { enum: REMINDER_KINDS }).notNull(),
    /** Which event and recipient, as `src/lib/reminders/job.ts` writes it. */
    key: text("key").notNull(),
    sentAt: text("sent_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.companyId, t.kind, t.key] }),
    check("company_reminder_kind_check", oneOf(t.kind, REMINDER_KINDS)),
  ],
);

/** How the cron jobs went, per job and Tallinn day. Deleted after 90 days (`src/lib/operator/job.ts`). */
export const jobRun = sqliteTable(
  "job_run",
  {
    name: text("name").notNull(),
    /** `YYYY-MM-DD` in Europe/Tallinn. */
    day: text("day").notNull(),
    runs: integer("runs").notNull(),
    failures: integer("failures").notNull(),
    /** The name of the latest error of the day; never its message. */
    lastError: text("last_error"),
    lastRunAt: text("last_run_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.name, t.day] })],
);

/** Anonymous sums per Tallinn day (docs/06 §6.6). Nothing here names a visitor, company or place. */
export const dailyMetric = sqliteTable(
  "daily_metric",
  {
    /** `YYYY-MM-DD` in Europe/Tallinn. */
    day: text("day").notNull(),
    metric: text("metric").notNull(),
    dimension: text("dimension").notNull(),
    count: integer("count").notNull(),
  },
  (t) => [primaryKey({ columns: [t.day, t.metric, t.dimension] })],
);

/**
 * A booking or a request for one. It holds its unit over `[blockStart, blockEnd)` while confirmed, or
 * while a request has not expired; `unverified` holds nothing. Times are UTC epoch ms, dates are
 * `YYYY-MM-DD` in Europe/Tallinn. The customer fields are erased on the schedule in
 * `src/lib/booking/retention.ts`; dates, price and status stay. See `src/lib/booking/`.
 */
export const booking = sqliteTable(
  "booking",
  {
    id: id(),
    companyId: companyId(),
    productId: text("product_id").references(() => product.id, { onDelete: "set null" }),
    /** `null` until the request holds a unit. */
    unitId: text("unit_id").references(() => unit.id, { onDelete: "set null" }),
    channel: text("channel", { enum: BOOKING_CHANNELS }).notNull(),
    status: text("status", { enum: BOOKING_STATUSES }).notNull().default("unverified"),
    startDate: text("start_date").notNull(),
    /** The day of pick-up. */
    endDate: text("end_date").notNull(),
    /** The rental itself, without buffers: delivery window start to pick-up time. */
    startsAt: integer("starts_ms").notNull(),
    endsAt: integer("ends_ms").notNull(),
    blockStart: integer("block_start_ms").notNull(),
    blockEnd: integer("block_end_ms").notNull(),
    fulfilment: text("fulfilment", { enum: FULFILMENTS }).notNull(),
    address: text("address"),
    lat: real("lat"),
    lng: real("lng"),
    customerName: text("customer_name"),
    customerEmail: text("customer_email"),
    customerPhone: text("customer_phone"),
    notes: text("notes"),
    /** Cents with VAT, as shown to the customer. A manual booking may have none. */
    priceTotal: integer("price_total"),
    priceSnapshot: text("price_snapshot", { mode: "json" }).$type<PriceSnapshot>().notNull(),
    termsSnapshot: text("terms_snapshot", { mode: "json" }).$type<TermsSnapshot>().notNull(),
    createdAt: text("created_at").notNull(),
    /** When the customer confirmed the email, or the company entered the booking. */
    requestedAt: integer("requested_ms"),
    /** While `unverified` the end of the emailed link, then the end of the hold. */
    expiresAt: integer("expires_ms"),
    /** SHA-256 of the token in the customer's link. */
    tokenHash: text("token_hash"),
    decidedAt: text("decided_at"),
    cancelReason: text("cancel_reason"),
  },
  (t) => [
    index("booking_company_status_idx").on(t.companyId, t.status),
    index("booking_unit_start_idx").on(t.unitId, t.blockStart),
    index("booking_status_expires_idx").on(t.status, t.expiresAt),
    index("booking_email_idx").on(t.customerEmail),
    uniqueIndex("booking_token_unique").on(t.tokenHash),
    check("booking_channel_check", oneOf(t.channel, BOOKING_CHANNELS)),
    check("booking_status_check", oneOf(t.status, BOOKING_STATUSES)),
    check("booking_fulfilment_check", oneOf(t.fulfilment, FULFILMENTS)),
    check("booking_order_check", sql`${col(t.blockEnd)} > ${col(t.blockStart)}`),
  ],
);

/**
 * A secret iCal link to a company's bookings and blocks, or to those of one unit. Only the SHA-256 of
 * the token is stored, so a link is shown once. Revoking deletes the row. See `src/lib/calendar-export/`.
 */
export const calendarExport = sqliteTable(
  "calendar_export",
  {
    id: id(),
    companyId: companyId(),
    /** `null` for the whole company. Cascades: a deleted unit's link must not widen to the company. */
    unitId: text("unit_id").references(() => unit.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    createdAt: text("created_at").notNull(),
    lastFetchedAt: text("last_fetched_at"),
  },
  (t) => [
    uniqueIndex("calendar_export_token_unique").on(t.tokenHash),
    index("calendar_export_company_idx").on(t.companyId),
  ],
);

/** A confirmed booking that overlaps busy time in its unit's calendar. The row stays, so it is flagged once. */
export const bookingConflict = sqliteTable("booking_conflict", {
  bookingId: text("booking_id")
    .primaryKey()
    .references(() => booking.id, { onDelete: "cascade" }),
  detectedAt: text("detected_at").notNull(),
  /** `null` until the email has gone out, so that a failed send is tried again. */
  emailedAt: text("emailed_at"),
  /** The company said it is the same booking, written twice. */
  dismissedAt: text("dismissed_at"),
});
