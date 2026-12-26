/** One user's switch for one company's monthly statistics email. */
import { and, eq } from "drizzle-orm";
import type { AccountDb } from "@/lib/account/db";
import { companyUser } from "@/lib/db/schema";

const link = (companyId: string, userId: string) =>
  and(eq(companyUser.companyId, companyId), eq(companyUser.userId, userId));

/** `false` also when the user is not linked to the company. */
export async function statsEmailOn(db: AccountDb, companyId: string, userId: string): Promise<boolean> {
  const [found] = await db.select({ on: companyUser.statsEmail }).from(companyUser).where(link(companyId, userId));
  return found?.on ?? false;
}

export async function setStatsEmail(db: AccountDb, companyId: string, userId: string, on: boolean): Promise<void> {
  await db.update(companyUser).set({ statsEmail: on }).where(link(companyId, userId));
}
