/** The daily count of companies, the supply side of the gates (docs/06 §6.6). */
import { and, count, countDistinct, eq, gte, notInArray } from "drizzle-orm";
import { adoptionReport } from "../calendar/queries";
import { createDb } from "../db/client";
import { company, product, productRate } from "../db/schema";
import { NON_PUBLIC_STATUSES } from "../db/validation";
import { addDays } from "../pricing/dates";
import { PRICE_STALE_DAYS } from "../pricing/price-display";
import { metricDay } from "./days";
import { COMPANY_DIMENSIONS, type CompanyDimension } from "./report";
import { setCounts } from "./store";

export async function snapshotCompanies({ env, now }: { env: Cloudflare.Env; now: Date }): Promise<void> {
  const db = createDb(env.DB);
  const day = metricDay(now);
  const [[listed], [confirmed], calendars] = await Promise.all([
    db
      .select({ total: count() })
      .from(company)
      .where(notInArray(company.status, [...NON_PUBLIC_STATUSES])),
    // As the pages show them: a claimed company with a rate of an active product that is not stale.
    db
      .select({ total: countDistinct(company.id) })
      .from(productRate)
      .innerJoin(product, eq(product.id, productRate.productId))
      .innerJoin(company, eq(company.id, product.companyId))
      .where(
        and(
          eq(company.status, "claimed"),
          eq(product.active, true),
          gte(productRate.confirmedAt, addDays(day, -PRICE_STALE_DAYS)),
        ),
      ),
    adoptionReport(db, now),
  ]);
  const values: Record<CompanyDimension, number> = {
    listed: listed.total,
    claimed: calendars.claimed,
    confirmed_prices: confirmed.total,
    calendar_working: calendars.working,
  };
  await setCounts(
    db,
    COMPANY_DIMENSIONS.map((dimension) => ({ day, metric: "companies", dimension, count: values[dimension] })),
  );
}
