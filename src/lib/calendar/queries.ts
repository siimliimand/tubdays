/**
 * What the pages read. Only claimed companies' feeds count, and no read here returns a link.
 * Availability is queried per request, outside the directory cache.
 */
import { and, asc, count, eq, gt, lt } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { busyInterval, calendarFeed, company } from "@/lib/db/schema";
import type { ProductType } from "@/lib/db/validation";
import type { DirectoryCompany } from "@/lib/directory/types";
import {
  companyAvailability,
  isAvailabilityKnown,
  isTrusted,
  rangeInterval,
  type DateRange,
  type FeedState,
} from "./availability";
import type { Availability } from "./types";

const claimed = eq(company.status, "claimed");

const STATE = {
  id: calendarFeed.id,
  slug: company.slug,
  productType: calendarFeed.productType,
  lastSuccessAt: calendarFeed.lastSuccessAt,
  hasWarnings: calendarFeed.hasWarnings,
  windowFrom: calendarFeed.windowFrom,
  windowUntil: calendarFeed.windowUntil,
};

/** Feeds by company slug, with the busy times that touch the days. One company with `slug`. */
export async function feedStates(db: Db, range: DateRange, slug?: string): Promise<Map<string, FeedState[]>> {
  const { start, end } = rangeInterval(range);
  const where = slug === undefined ? claimed : and(claimed, eq(company.slug, slug));
  const [feeds, busy] = await Promise.all([
    db.select(STATE).from(calendarFeed).innerJoin(company, eq(company.id, calendarFeed.companyId)).where(where),
    db
      .select({ feedId: busyInterval.feedId, start: busyInterval.start, end: busyInterval.end })
      .from(busyInterval)
      .innerJoin(calendarFeed, eq(calendarFeed.id, busyInterval.feedId))
      .innerJoin(company, eq(company.id, calendarFeed.companyId))
      .where(and(where, lt(busyInterval.start, end), gt(busyInterval.end, start))),
  ]);
  const busyOf = Map.groupBy(busy, (row) => row.feedId);
  const states = feeds.map((feed) => ({ ...feed, busy: busyOf.get(feed.id) ?? [] }));
  return Map.groupBy(states, (feed) => feed.slug);
}

/** By company slug; a company that is not in the map has no calendar, so `unknown`. */
export async function availabilityBySlug(
  db: Db,
  range: DateRange,
  now: Date,
  type?: ProductType,
): Promise<Map<string, Availability>> {
  const states = await feedStates(db, range);
  return new Map([...states].map(([slug, feeds]) => [slug, companyAvailability(feeds, range, now, type)]));
}

/** Fills `availabilityKnown` in, for the ranking. */
export async function withAvailabilityKnown(
  db: Db,
  companies: DirectoryCompany[],
  now: Date,
): Promise<DirectoryCompany[]> {
  const feeds = await db
    .select(STATE)
    .from(calendarFeed)
    .innerJoin(company, eq(company.id, calendarFeed.companyId))
    .where(claimed);
  const feedsOf = Map.groupBy(feeds, (feed) => feed.slug);
  return companies.map((entry) => ({
    ...entry,
    availabilityKnown: isAvailabilityKnown(feedsOf.get(entry.slug) ?? [], now),
  }));
}

export interface FailingFeed {
  companyId: string;
  companyName: string;
  label: string;
  errorCode: string | null;
  lastSuccessAt: string | null;
}

/** For Gate 1.5: how many claimed companies share a calendar that works, and which feeds don't. */
export async function adoptionReport(db: Db, now: Date) {
  const [[{ total }], feeds] = await Promise.all([
    db.select({ total: count() }).from(company).where(claimed),
    db
      .select({
        companyId: company.id,
        companyName: company.name,
        label: calendarFeed.label,
        errorCode: calendarFeed.errorCode,
        lastSuccessAt: calendarFeed.lastSuccessAt,
      })
      .from(calendarFeed)
      .innerJoin(company, eq(company.id, calendarFeed.companyId))
      .where(claimed)
      .orderBy(asc(company.name), asc(calendarFeed.label)),
  ]);
  const works = (feed: FailingFeed) => isTrusted(feed, now);
  return {
    claimed: total,
    connected: new Set(feeds.map((feed) => feed.companyId)).size,
    working: new Set(feeds.filter(works).map((feed) => feed.companyId)).size,
    failing: feeds.filter((feed) => feed.errorCode !== null || !works(feed)),
  };
}
