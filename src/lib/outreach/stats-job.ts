/**
 * The monthly statistics email, run daily. It sends on the first days of a month; a row per company,
 * user and month keeps a repeated run from sending twice. Logs carry ids, never addresses.
 */
import { and, count, eq, gte, inArray, isNotNull, isNull, lt } from "drizzle-orm";
import { appOrigin } from "@/lib/account/mail";
import { STAT_TYPES } from "@/lib/account/stats";
import { createDb } from "@/lib/db/client";
import { accountUser, company, companyUser, referralEvent, statsEmailLog } from "@/lib/db/schema";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { sendEmail } from "@/lib/email";
import { deliveryAddress } from "@/lib/email/recipient";
import { linkKey, outreachSender } from "./config";
import { statsEmail } from "./emails";
import { offPath } from "./links";
import { reportPeriod, type ReportPeriod } from "./period";

type StatsDb = ReturnType<typeof createDb>;

export async function sendStatsEmails({ env, now }: { env: Cloudflare.Env; now: Date }): Promise<void> {
  const period = reportPeriod(now);
  if (!period) return;
  const db = createDb(env.DB);
  const due = await usersDue(db, period.month);
  if (due.length === 0) return;

  const key = linkKey(env);
  const from = outreachSender(env);
  if (!key || !from) throw new Error("LINK_KEY or OUTREACH_FROM is not set");
  const origin = appOrigin(env.ENVIRONMENT, null);

  const byCompany = new Map<string, Awaited<ReturnType<typeof monthCounts>>>();
  for (const { companyId, slug, name, userId, email } of due) {
    const counts = byCompany.get(companyId) ?? (await monthCounts(db, companyId, period));
    byCompany.set(companyId, counts);
    if (counts.every((c) => c.count === 0)) continue;
    const to = deliveryAddress(env, email);
    if (!to) continue;

    const offUrl = `${origin}${await offPath(key, { kind: "statsOff", companyId, userId })}`;
    const dashboardUrl = `${origin}/minu/${encodeURIComponent(slug)}`;
    const text = statsEmail({
      companyName: name,
      month: period.month,
      counts,
      dashboardUrl,
      offUrl,
      contact: CONTACT_EMAIL,
    });

    const row = { companyId, userId, month: period.month };
    // Written before sending: another run at the same time gets nothing back and leaves it alone.
    const claimed = await db
      .insert(statsEmailLog)
      .values({ ...row, sentAt: now.toISOString() })
      .onConflictDoNothing()
      .returning({ month: statsEmailLog.month });
    if (claimed.length === 0) continue;
    try {
      await sendEmail({ ...text, to, from, replyTo: CONTACT_EMAIL, tag: "statistics" });
    } catch (error) {
      console.error(
        `Statistics email for company ${companyId}, user ${userId} not sent`,
        error instanceof Error ? error.name : typeof error,
      );
      // Without the row a later day of this week tries again.
      await db
        .delete(statsEmailLog)
        .where(
          and(
            eq(statsEmailLog.companyId, row.companyId),
            eq(statsEmailLog.userId, row.userId),
            eq(statsEmailLog.month, row.month),
          ),
        );
    }
  }
}

/** Linked users of claimed companies who accepted the terms, want the email and have not had this month's. */
function usersDue(db: StatsDb, month: string) {
  return db
    .select({
      companyId: company.id,
      slug: company.slug,
      name: company.name,
      userId: accountUser.id,
      email: accountUser.email,
    })
    .from(companyUser)
    .innerJoin(company, eq(company.id, companyUser.companyId))
    .innerJoin(accountUser, eq(accountUser.id, companyUser.userId))
    .leftJoin(
      statsEmailLog,
      and(
        eq(statsEmailLog.companyId, companyUser.companyId),
        eq(statsEmailLog.userId, companyUser.userId),
        eq(statsEmailLog.month, month),
      ),
    )
    .where(
      and(
        eq(company.status, "claimed"),
        isNotNull(companyUser.termsVersion),
        eq(companyUser.statsEmail, true),
        isNull(statsEmailLog.month),
      ),
    );
}

/** Every type of the dashboard, with 0 for those without events. */
async function monthCounts(db: StatsDb, companyId: string, { from, to }: ReportPeriod) {
  const rows = await db
    .select({ type: referralEvent.type, count: count() })
    .from(referralEvent)
    .where(
      and(
        eq(referralEvent.companyId, companyId),
        inArray(referralEvent.type, [...STAT_TYPES]),
        gte(referralEvent.createdAt, from),
        lt(referralEvent.createdAt, to),
      ),
    )
    .groupBy(referralEvent.type);
  return STAT_TYPES.map((type) => ({ type, count: rows.find((r) => r.type === type)?.count ?? 0 }));
}
