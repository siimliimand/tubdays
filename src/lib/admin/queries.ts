/** Admin reads. Unlike the public queries, these include hidden and removed companies. */
import { and, asc, eq, isNull, or } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { company, deliveryRule, outreach, product, publicPrice, serviceArea } from "@/lib/db/schema";
import { COMPANY_STATUSES, OUTREACH_STATUSES } from "@/lib/db/validation";

export type CompanyStatus = (typeof COMPANY_STATUSES)[number];
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export interface CompanyFilter {
  /** Part of the company's name, any case. */
  search?: string;
  status?: CompanyStatus;
  outreach?: OutreachStatus;
}

export async function listCompanies(db: Db, filter: CompanyFilter = {}) {
  const byOutreach =
    filter.outreach === "not_contacted"
      ? // No outreach row yet means nobody has been in touch.
        or(isNull(outreach.companyId), eq(outreach.status, "not_contacted"))
      : filter.outreach && eq(outreach.status, filter.outreach);

  const rows = await db
    .select({
      id: company.id,
      slug: company.slug,
      name: company.name,
      status: company.status,
      outreachStatus: outreach.status,
      doNotContact: outreach.doNotContact,
    })
    .from(company)
    .leftJoin(outreach, eq(outreach.companyId, company.id))
    .where(and(filter.status && eq(company.status, filter.status), byOutreach))
    .orderBy(asc(company.name), asc(company.slug));

  // SQLite only ignores case for ASCII, so "õ" would not find "Õ". There are a few hundred rows at most.
  const search = filter.search?.trim().toLocaleLowerCase("et");
  return rows
    .filter((row) => !search || row.name.toLocaleLowerCase("et").includes(search))
    .map((row) => ({ ...row, outreachStatus: row.outreachStatus ?? ("not_contacted" as const) }));
}

export async function getCompanyDetail(db: Db, id: string) {
  const [found] = await db.select().from(company).where(eq(company.id, id));
  if (!found) return null;
  const [products, prices, areas, [delivery], [contact]] = await Promise.all([
    db.select().from(product).where(eq(product.companyId, id)).orderBy(asc(product.type), asc(product.name)),
    db.select().from(publicPrice).where(eq(publicPrice.companyId, id)),
    db.select().from(serviceArea).where(eq(serviceArea.companyId, id)),
    db.select().from(deliveryRule).where(eq(deliveryRule.companyId, id)),
    db.select().from(outreach).where(eq(outreach.companyId, id)),
  ]);
  return { company: found, products, prices, areas, delivery: delivery ?? null, outreach: contact ?? null };
}

export type CompanyDetail = NonNullable<Awaited<ReturnType<typeof getCompanyDetail>>>;
