/**
 * Directory queries. Anything shown to the public must come through `publicCompanies` or
 * `companiesInBoundingBox`, which leave out hidden and removed companies.
 */
import { and, asc, between, eq, getTableColumns, isNull, notInArray, or, type SQL } from "drizzle-orm";
import type { Db } from "./client";
import { company, outreach } from "./schema";
import { NON_PUBLIC_STATUSES } from "./validation";

export interface BoundingBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

const isPublic = (): SQL => notInArray(company.status, [...NON_PUBLIC_STATUSES]);

export function publicCompanies(db: Db) {
  return db.select().from(company).where(isPublic()).orderBy(asc(company.name), asc(company.slug));
}

/**
 * Public companies based inside the box, edges included: a cheap prefilter before calculating
 * distances. It says nothing about who delivers there.
 */
export function companiesInBoundingBox(db: Db, box: BoundingBox) {
  return db
    .select()
    .from(company)
    .where(
      and(isPublic(), between(company.lat, box.minLat, box.maxLat), between(company.lng, box.minLng, box.maxLng)),
    )
    .orderBy(asc(company.name), asc(company.slug));
}

/** Unclaimed companies nobody has contacted yet and who haven't objected, oldest first. */
export function nextToContact(db: Db, limit = 20) {
  return db
    .select(getTableColumns(company))
    .from(company)
    .leftJoin(outreach, eq(outreach.companyId, company.id))
    .where(
      and(
        eq(company.status, "unclaimed"),
        or(isNull(outreach.companyId), and(eq(outreach.status, "not_contacted"), eq(outreach.doNotContact, false))),
      ),
    )
    .orderBy(asc(company.createdAt), asc(company.slug))
    .limit(limit);
}
