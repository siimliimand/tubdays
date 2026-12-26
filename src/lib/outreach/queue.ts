/** Who else on the admin's list may be written to. Never-contacted companies come from `nextToContact`. */
import { and, asc, eq, ne } from "drizzle-orm";
import type { AccountDb } from "@/lib/account/db";
import { todayInTallinn } from "@/lib/admin/dates";
import { company, outreach } from "@/lib/db/schema";
import { refusalFor } from "./eligibility";

/** Unclaimed companies contacted long enough ago, longest ago first. */
export async function contactedBefore(db: AccountDb, now = new Date()) {
  const today = todayInTallinn(now);
  const rows = await db
    .select({
      id: company.id,
      name: company.name,
      email: company.email,
      type: company.type,
      status: company.status,
      doNotContact: outreach.doNotContact,
      lastContactAt: outreach.lastContactAt,
    })
    .from(company)
    .innerJoin(outreach, eq(outreach.companyId, company.id))
    .where(and(eq(company.status, "unclaimed"), ne(outreach.status, "not_contacted")))
    .orderBy(asc(outreach.lastContactAt), asc(company.slug));
  return rows.filter((row) => refusalFor(row, today) === null);
}
