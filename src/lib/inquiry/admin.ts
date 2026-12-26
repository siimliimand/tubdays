import { desc, eq, getTableColumns } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { company, inquiry } from "@/lib/db/schema";

/** Every stored inquiry, newest first. Retention keeps the list to a year. */
export function listInquiries(db: Db) {
  return db
    .select({ ...getTableColumns(inquiry), companyName: company.name })
    .from(inquiry)
    .innerJoin(company, eq(company.id, inquiry.companyId))
    .orderBy(desc(inquiry.createdAt), desc(inquiry.id));
}

/** Referral events hold nothing about the customer, so they stay. */
export async function deleteInquiry(db: Db, id: string): Promise<void> {
  await db.delete(inquiry).where(eq(inquiry.id, id));
}
