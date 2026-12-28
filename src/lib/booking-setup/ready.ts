/** Whether a company can take bookings, read from the database. */
import { and, eq, inArray, type SQL } from "drizzle-orm";
import { TERMS_VERSION } from "@/lib/account/terms";
import { todayInTallinn } from "@/lib/admin/dates";
import type { Db } from "@/lib/db/client";
import {
  bookingSettings,
  calendarFeed,
  company,
  companyUser,
  deliveryRule,
  product,
  productRate,
  unit,
} from "@/lib/db/schema";
import { missingForBooking } from "./readiness";
import type { BookingReadiness } from "./types";

/** By company id, for the companies that `where` picks from the `company` table. */
async function readiness(db: Db, where: SQL, now: Date): Promise<Map<string, BookingReadiness>> {
  const [companies, accepted, products, units, deliveries, feeds] = await Promise.all([
    db
      .select({
        id: company.id,
        status: company.status,
        allowed: bookingSettings.allowed,
        enabled: bookingSettings.enabled,
        deliveryFrom: bookingSettings.deliveryFrom,
        deliveryTo: bookingSettings.deliveryTo,
        pickupBy: bookingSettings.pickupBy,
        rentalTerms: bookingSettings.rentalTerms,
        cancellationPolicy: bookingSettings.cancellationPolicy,
      })
      .from(company)
      .leftJoin(bookingSettings, eq(bookingSettings.companyId, company.id))
      .where(where),
    db
      .select({ companyId: companyUser.companyId })
      .from(companyUser)
      .innerJoin(company, eq(company.id, companyUser.companyId))
      .where(and(where, eq(companyUser.termsVersion, TERMS_VERSION))),
    db
      .select({
        id: product.id,
        companyId: product.companyId,
        active: product.active,
        rateConfirmedAt: productRate.confirmedAt,
      })
      .from(product)
      .innerJoin(company, eq(company.id, product.companyId))
      .leftJoin(productRate, eq(productRate.productId, product.id))
      .where(where),
    db
      .select({
        id: unit.id,
        productId: unit.productId,
        companyId: product.companyId,
        unitActive: unit.active,
        productActive: product.active,
      })
      .from(unit)
      .innerJoin(product, eq(product.id, unit.productId))
      .innerJoin(company, eq(company.id, product.companyId))
      .where(where),
    db
      .select({ companyId: deliveryRule.companyId, type: deliveryRule.type, selfPickup: deliveryRule.selfPickup })
      .from(deliveryRule)
      .innerJoin(company, eq(company.id, deliveryRule.companyId))
      .where(where),
    db
      .select({ companyId: calendarFeed.companyId, unitId: calendarFeed.unitId })
      .from(calendarFeed)
      .innerJoin(company, eq(company.id, calendarFeed.companyId))
      .where(where),
  ]);

  const today = todayInTallinn(now);
  const terms = new Set(accepted.map((row) => row.companyId));
  const productsOf = Map.groupBy(products, (row) => row.companyId);
  const unitsOf = Map.groupBy(units, (row) => row.companyId);
  const feedsOf = Map.groupBy(feeds, (row) => row.companyId);
  const deliveryOf = new Map(deliveries.map((row) => [row.companyId, row]));

  return new Map(
    companies.map((row) => {
      const missing = missingForBooking(
        {
          claimed: row.status === "claimed",
          allowed: row.allowed === true,
          termsAccepted: terms.has(row.id),
          products: productsOf.get(row.id) ?? [],
          units: (unitsOf.get(row.id) ?? []).map((u) => ({ ...u, active: u.unitActive && u.productActive })),
          delivery: deliveryOf.get(row.id) ?? null,
          settings: row,
          feedUnitIds: (feedsOf.get(row.id) ?? []).map((feed) => feed.unitId),
        },
        today,
      );
      const enabled = row.enabled === true;
      return [row.id, { missing, enabled, on: enabled && missing.length === 0 }];
    }),
  );
}

/** What is missing, and whether booking is on. An unknown company has it off. */
export async function bookingReady(db: Db, companyId: string, now: Date): Promise<BookingReadiness> {
  const found = (await readiness(db, eq(company.id, companyId), now)).get(companyId);
  return found ?? { missing: ["claimed"], enabled: false, on: false };
}

/** The ids of the companies that have booking on. One company with `slug`. */
export async function companiesWithBooking(db: Db, now: Date, slug?: string): Promise<Set<string>> {
  // A subquery: D1 allows only 100 bound parameters in a statement.
  const switchedOn = inArray(
    company.id,
    db
      .select({ id: bookingSettings.companyId })
      .from(bookingSettings)
      .where(and(eq(bookingSettings.allowed, true), eq(bookingSettings.enabled, true))),
  );
  const states = await readiness(db, slug === undefined ? switchedOn : and(switchedOn, eq(company.slug, slug))!, now);
  return new Set([...states].filter(([, state]) => state.on).map(([id]) => id));
}
