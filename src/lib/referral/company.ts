import { and, eq, notInArray } from "drizzle-orm";
import { createDb } from "../db/client";
import { company } from "../db/schema";
import { NON_PUBLIC_STATUSES } from "../db/validation";
import { getBinding } from "../env";

/** The contact details of one public company. Hidden and removed companies are not found. */
export function findPublicCompany(slug: string) {
  return createDb(getBinding("DB"))
    .select({
      id: company.id,
      website: company.website,
      facebook: company.facebook,
      instagram: company.instagram,
      email: company.email,
      phone: company.phone,
    })
    .from(company)
    .where(and(eq(company.slug, slug), notInArray(company.status, [...NON_PUBLIC_STATUSES])))
    .get();
}
