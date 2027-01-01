/**
 * What the pages read. Only claimed companies' feeds count, and no read here returns a link.
 * Availability is queried per request, outside the directory cache.
 */
import { and, asc, count, eq, gt, lt } from "drizzle-orm";
import { asInstant, isOccupying } from "@/lib/availability";
import { portalOccupancy } from "@/lib/booking-setup/occupancy";
import { companiesWithBooking } from "@/lib/booking-setup/ready";
import type { Db } from "@/lib/db/client";
import { busyInterval, calendarFeed, company, product, unit } from "@/lib/db/schema";
import type { DirectoryCompany } from "@/lib/directory/types";
import type { SearchType } from "@/lib/search/constants";
import {
  isAvailabilityKnown,
  isTrusted,
  rangeInterval,
  stateAvailability,
  type CompanyState,
  type DateRange,
} from "./availability";
import type { Availability } from "./types";

const claimed = eq(company.status, "claimed");

const STATE = {
  id: calendarFeed.id,
  slug: company.slug,
  productType: calendarFeed.productType,
  unitId: calendarFeed.unitId,
  lastSuccessAt: calendarFeed.lastSuccessAt,
  hasWarnings: calendarFeed.hasWarnings,
  windowFrom: calendarFeed.windowFrom,
  windowUntil: calendarFeed.windowUntil,
};

/** Feeds by company slug, with the busy times that touch the days. One company with `slug`. */
async function feedStates(db: Db, range: DateRange, slug?: string) {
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

/** By company slug, what says something about the days. One company with `slug`. */
export async function calendarStates(
  db: Db,
  range: DateRange,
  now: Date,
  slug?: string,
): Promise<Map<string, CompanyState>> {
  const where = slug === undefined ? claimed : and(claimed, eq(company.slug, slug))!;
  const [feeds, units] = await Promise.all([
    feedStates(db, range, slug),
    db
      .select({ id: unit.id, companyId: company.id, slug: company.slug, productType: product.type })
      .from(unit)
      .innerJoin(product, eq(product.id, unit.productId))
      .innerJoin(company, eq(company.id, product.companyId))
      .where(and(where, eq(unit.active, true), eq(product.active, true))),
  ]);
  const states = new Map<string, CompanyState>(
    [...feeds].map(([key, own]) => [key, { feeds: own, units: [], bookingOn: false }]),
  );
  if (units.length === 0) return states;

  const { start, end } = rangeInterval(range);
  const at = asInstant(now.getTime());
  const [occupancy, booking] = await Promise.all([
    portalOccupancy(db, where, { start: asInstant(start), end: asInstant(end) }, at),
    companiesWithBooking(db, now, slug),
  ]);
  const takenOf = Map.groupBy(
    occupancy.filter((item) => isOccupying(item, at)),
    (item) => item.unitId,
  );
  for (const [key, own] of Map.groupBy(units, (row) => row.slug)) {
    const companyFeeds = feeds.get(key) ?? [];
    states.set(key, {
      feeds: companyFeeds,
      units: own.map(({ id, productType }) => ({
        productType,
        feeds: companyFeeds.filter((feed) => feed.unitId === id),
        taken: takenOf.get(id) ?? [],
      })),
      bookingOn: booking.has(own[0].companyId),
    });
  }
  return states;
}

/** By company slug; a company that is not in the map has no calendar and no unit, so `unknown`. */
export async function availabilityBySlug(
  db: Db,
  range: DateRange,
  now: Date,
  type?: SearchType,
): Promise<Map<string, Availability>> {
  const states = await calendarStates(db, range, now);
  return new Map([...states].map(([slug, state]) => [slug, stateAvailability(state, range, now, type)]));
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
