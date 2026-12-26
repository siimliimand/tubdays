/** Reads and writes of `daily_metric`. */
import { asc, gte, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { dailyMetric } from "../db/schema";
import type { LocalDate } from "../pricing/types";
import type { Increment } from "./body";
import { metricDay } from "./days";
import type { MetricRow } from "./report";

const TARGET = [dailyMetric.day, dailyMetric.metric, dailyMetric.dimension];

/** Adds to the counters of the day `now` is on in Estonia. */
export async function addCounts(db: Db, counts: readonly Increment[], now: Date): Promise<void> {
  const day = metricDay(now);
  await db
    .insert(dailyMetric)
    .values(counts.map((entry) => ({ day, ...entry })))
    .onConflictDoUpdate({ target: TARGET, set: { count: sql`${dailyMetric.count} + excluded.count` } });
}

/** Replaces the values of the day: for figures that are counted afresh, not added up. */
export async function setCounts(db: Db, rows: readonly MetricRow[]): Promise<void> {
  await db
    .insert(dailyMetric)
    .values([...rows])
    .onConflictDoUpdate({ target: TARGET, set: { count: sql`excluded.count` } });
}

export async function readCounts(db: Db, from: LocalDate): Promise<MetricRow[]> {
  const rows = await db.select().from(dailyMetric).where(gte(dailyMetric.day, from)).orderBy(asc(dailyMetric.day));
  return rows as MetricRow[];
}
