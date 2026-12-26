/** One company's own referral counts. */
import { and, count, eq, gte, inArray, sql } from "drizzle-orm";
import { referralEvent } from "@/lib/db/schema";
import type { AccountDb } from "./db";
import { DAY_MS } from "./tokens";

export const STAT_TYPES = ["view", "website_click", "phone_reveal", "email_click", "inquiry"] as const;

export interface Stat {
  type: (typeof STAT_TYPES)[number];
  /** The last 7, 30 and 90 days. */
  counts: [number, number, number];
}

export async function companyStats(db: AccountDb, companyId: string, now = new Date()): Promise<Stat[]> {
  const since = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString();
  const within = (days: number) => sql<number>`sum(${referralEvent.createdAt} >= ${since(days)})`.mapWith(Number);

  const rows = await db
    .select({ type: referralEvent.type, d7: within(7), d30: within(30), d90: count() })
    .from(referralEvent)
    .where(
      and(
        eq(referralEvent.companyId, companyId),
        inArray(referralEvent.type, [...STAT_TYPES]),
        gte(referralEvent.createdAt, since(90)),
      ),
    )
    .groupBy(referralEvent.type);

  return STAT_TYPES.map((type) => {
    const row = rows.find((r) => r.type === type);
    return { type, counts: row ? [row.d7, row.d30, row.d90] : [0, 0, 0] };
  });
}
