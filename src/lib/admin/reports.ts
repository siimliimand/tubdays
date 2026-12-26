import { and, asc, count, eq, gte, isNull, lt, notInArray, or, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { company, product, publicPrice, referralEvent } from "@/lib/db/schema";
import { NON_PUBLIC_STATUSES, REFERRAL_TYPES } from "@/lib/db/validation";
import { addDays, diffDays, PRICE_STALE_DAYS, type LocalDate } from "@/lib/pricing";

/** A public price checked longer ago than this is due for a new check. */
export const PRICE_CHECK_DAYS = 90;

/** Public prices due for a check, oldest first. `hidden` ones are no longer shown to visitors. */
export async function stalePrices(db: Db, today: LocalDate) {
  const rows = await db
    .select({
      companyId: company.id,
      companyName: company.name,
      productName: product.name,
      amount: publicPrice.amount,
      sourceUrl: publicPrice.sourceUrl,
      checkedAt: publicPrice.checkedAt,
    })
    .from(publicPrice)
    .innerJoin(company, eq(company.id, publicPrice.companyId))
    .leftJoin(product, eq(product.id, publicPrice.productId))
    .where(
      and(
        notInArray(company.status, [...NON_PUBLIC_STATUSES]),
        or(isNull(publicPrice.productId), eq(product.active, true)),
        lt(publicPrice.checkedAt, addDays(today, -PRICE_CHECK_DAYS)),
      ),
    )
    .orderBy(asc(publicPrice.checkedAt), asc(company.name));

  return rows.map((row) => {
    const age = diffDays(row.checkedAt as LocalDate, today);
    return { ...row, age, hidden: age > PRICE_STALE_DAYS };
  });
}

export const REFERRAL_WINDOWS = [7, 30, 90] as const;

/** Events in the last 7, 30 and 90 days, in that order. */
export type Counts = [number, number, number];

/** Referral events per company and type, and the total of each type (zero when there are none). */
export async function referralCounts(db: Db, now = new Date()) {
  const since = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  const within = (days: number) => sql<number>`sum(${referralEvent.createdAt} >= ${since(days)})`.mapWith(Number);

  const rows = await db
    .select({
      companyId: company.id,
      companyName: company.name,
      type: referralEvent.type,
      d7: within(7),
      d30: within(30),
      d90: count(),
    })
    .from(referralEvent)
    .innerJoin(company, eq(company.id, referralEvent.companyId))
    .where(gte(referralEvent.createdAt, since(90)))
    .groupBy(company.id, referralEvent.type)
    .orderBy(asc(company.name), asc(company.id), asc(referralEvent.type));

  const companies = rows.map(({ d7, d30, d90, ...row }) => ({ ...row, counts: [d7, d30, d90] as Counts }));
  const totals = REFERRAL_TYPES.map((type) => ({
    type,
    counts: companies
      .filter((row) => row.type === type)
      .reduce<Counts>((sum, row) => sum.map((n, i) => n + row.counts[i]) as Counts, [0, 0, 0]),
  }));
  return { companies, totals };
}
