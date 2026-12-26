/** What a signed "stop these emails" link shows and does. Callers have checked the signature. */
import { eq, sql } from "drizzle-orm";
import type { AccountDb } from "@/lib/account/db";
import { todayInTallinn } from "@/lib/admin/dates";
import { company, outreach } from "@/lib/db/schema";
import { message } from "@/lib/directory/format";
import type { LinkTarget } from "./links";
import { setStatsEmail, statsEmailOn } from "./preference";

/** `null` when the company no longer exists. `done`: there is nothing left to stop. */
export async function offState(db: AccountDb, target: LinkTarget) {
  const [found] = await db
    .select({ name: company.name, doNotContact: outreach.doNotContact })
    .from(company)
    .leftJoin(outreach, eq(outreach.companyId, company.id))
    .where(eq(company.id, target.companyId));
  if (!found) return null;
  const done =
    target.kind === "optOut"
      ? Boolean(found.doNotContact)
      : // Someone no longer linked to the company gets nothing either.
        !(await statsEmailOn(db, target.companyId, target.userId));
  return { companyName: found.name, done };
}

export async function stopEmails(db: AccountDb, target: LinkTarget, now = new Date()): Promise<void> {
  if (target.kind === "statsOff") return setStatsEmail(db, target.companyId, target.userId, false);

  const note = message("outreach.note.objected", { date: todayInTallinn(now) });
  await db
    .insert(outreach)
    .values({ companyId: target.companyId, doNotContact: true, notes: note })
    .onConflictDoUpdate({
      target: outreach.companyId,
      set: { doNotContact: true, notes: sql`coalesce(${outreach.notes} || char(10), '') || ${note}` },
      // A second press adds no second note.
      setWhere: eq(outreach.doNotContact, false),
    });
}
