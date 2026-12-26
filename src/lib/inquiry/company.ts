import { and, eq, isNotNull, isNull, ne, notInArray, or } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { company, outreach, product } from "@/lib/db/schema";
import { NON_PUBLIC_STATUSES, type ProductType } from "@/lib/db/validation";

export interface InquiryCompany {
  id: string;
  name: string;
  /** Never send this to the browser. */
  email: string;
  hasPhone: boolean;
  /** Types of the company's active products. */
  productTypes: ProductType[];
}

/**
 * The company, if it can receive inquiries: public, with an email address and no objection to being
 * contacted. The form and the action both ask here, so they cannot disagree.
 */
export async function findInquiryCompany(db: Db, slug: string): Promise<InquiryCompany | null> {
  const row = await db
    .select({ id: company.id, name: company.name, email: company.email, phone: company.phone })
    .from(company)
    .leftJoin(outreach, eq(outreach.companyId, company.id))
    .where(
      and(
        eq(company.slug, slug),
        notInArray(company.status, [...NON_PUBLIC_STATUSES]),
        isNotNull(company.email),
        ne(company.email, ""),
        or(isNull(outreach.doNotContact), eq(outreach.doNotContact, false)),
      ),
    )
    .get();
  if (!row?.email) return null;

  const products = await db
    .selectDistinct({ type: product.type })
    .from(product)
    .where(and(eq(product.companyId, row.id), eq(product.active, true)))
    .orderBy(product.type);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    hasPhone: Boolean(row.phone),
    productTypes: products.map((p) => p.type),
  };
}
