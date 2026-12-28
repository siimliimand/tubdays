/** A company that takes bookings right now, with what its booking form needs. Server code only. */
import { eq } from "drizzle-orm";
import { companiesWithBooking } from "@/lib/booking-setup/ready";
import type { Db } from "@/lib/db/client";
import { bookingSettings, company, product, productBuffer, unit } from "@/lib/db/schema";
import { readCompanies } from "@/lib/directory/read";
import { estonianDate } from "@/lib/directory/today";
import type { DirectoryCompany } from "@/lib/directory/types";
import { freshRates } from "@/lib/estimate/calculate";
import type { Buffer } from "./interval";
import type { TermsSnapshot } from "./types";

export interface BookableProduct {
  id: string;
  name: string;
  buffer: Buffer | null;
  /** Active units, preferred first. */
  unitIds: string[];
}

export interface BookingCompany {
  id: string;
  slug: string;
  name: string;
  phone: string | null;
  email: string | null;
  legalName: string | null;
  registryCode: string | null;
  /** Rates, extras, delivery rule and service areas, as the directory reads them. */
  listing: DirectoryCompany;
  settings: TermsSnapshot;
  /** Products with a fresh confirmed rate and a unit. */
  products: BookableProduct[];
}

/** `null` when there is no such company or it takes no bookings. */
export async function findBookingCompany(db: Db, slug: string, now: Date): Promise<BookingCompany | null> {
  const [id] = await companiesWithBooking(db, now, slug);
  if (!id) return null;
  const today = estonianDate(now);
  const [companies, contacts, settings, units] = await Promise.all([
    readCompanies(db, today),
    db
      .select({
        phone: company.phone,
        email: company.email,
        legalName: company.legalName,
        registryCode: company.registryCode,
      })
      .from(company)
      .where(eq(company.id, id))
      .get(),
    db.select().from(bookingSettings).where(eq(bookingSettings.companyId, id)).get(),
    db
      .select({
        id: unit.id,
        sortOrder: unit.sortOrder,
        productId: product.id,
        productName: product.name,
        unitActive: unit.active,
        productActive: product.active,
        beforeHours: productBuffer.beforeHours,
        afterHours: productBuffer.afterHours,
      })
      .from(unit)
      .innerJoin(product, eq(product.id, unit.productId))
      .leftJoin(productBuffer, eq(productBuffer.productId, product.id))
      .where(eq(product.companyId, id))
      .orderBy(unit.sortOrder, unit.id),
  ]);
  const listing = companies.find((c) => c.slug === slug);
  if (!listing || !contacts || !settings) return null;
  const { rentalTerms, cancellationPolicy, deliveryFrom, deliveryTo, pickupBy } = settings;
  // Booking being on means these are all set.
  if (!rentalTerms || !cancellationPolicy || !deliveryFrom || !deliveryTo || !pickupBy) return null;

  const rated = new Set(freshRates(listing, today).map((rate) => rate.product.id));
  const active = units.filter((u) => u.unitActive && u.productActive && rated.has(u.productId));
  const products = [...Map.groupBy(active, (u) => u.productId).values()].map((own) => ({
    id: own[0].productId,
    name: own[0].productName,
    buffer: own[0].beforeHours === null ? null : { beforeHours: own[0].beforeHours, afterHours: own[0].afterHours! },
    unitIds: own.map((u) => u.id),
  }));

  return {
    id,
    slug,
    name: listing.name,
    ...contacts,
    listing,
    settings: { rentalTerms, cancellationPolicy, deliveryFrom, deliveryTo, pickupBy },
    products: products.sort((a, b) => a.name.localeCompare(b.name, "et")),
  };
}
