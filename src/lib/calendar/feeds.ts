/**
 * A company's own feeds. Callers have checked that the user may edit the company; every write here
 * also names the company, so a feed id of another one changes nothing.
 */
import { and, asc, count, eq, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { calendarFeed, product, unit } from "@/lib/db/schema";
import { decryptFeedUrl, encryptFeedUrl } from "./crypto";
import type { FeedInput, FeedSettings } from "./forms";
import { readFeed, type ReadErrorCode, type Send } from "./read-feed";
import { saveRead } from "./sync";
import { MAX_FEEDS } from "./types";

/** Without the link: after it is saved, only its host is shown. */
export function listFeeds(db: Db, companyId: string) {
  return db
    .select({
      id: calendarFeed.id,
      urlHost: calendarFeed.urlHost,
      label: calendarFeed.label,
      productType: calendarFeed.productType,
      unitId: calendarFeed.unitId,
      allDayOnly: calendarFeed.allDayOnly,
      includeKeywords: calendarFeed.includeKeywords,
      excludeKeywords: calendarFeed.excludeKeywords,
      lastSuccessAt: calendarFeed.lastSuccessAt,
      errorCode: calendarFeed.errorCode,
      hasWarnings: calendarFeed.hasWarnings,
    })
    .from(calendarFeed)
    .where(eq(calendarFeed.companyId, companyId))
    .orderBy(asc(calendarFeed.createdAt), asc(calendarFeed.id));
}

export type ListedFeed = Awaited<ReturnType<typeof listFeeds>>[number];

export interface Store {
  db: Db;
  /** For the transaction that stores what was read. */
  d1: D1Database;
  key: CryptoKey;
  fetch?: Send;
}

export type FeedResult = { ok: true } | { ok: false; reason: "limit" | "missing" | "unit" } | { ok: false; code: ReadErrorCode };

/** Whether `unitId` is a unit of the company, or no unit at all. */
async function ownUnit(db: Db, companyId: string, unitId: string | null): Promise<boolean> {
  if (unitId === null) return true;
  const [found] = await db
    .select({ id: unit.id })
    .from(unit)
    .innerJoin(product, eq(product.id, unit.productId))
    .where(and(eq(unit.id, unitId), eq(product.companyId, companyId)));
  return Boolean(found);
}

const settingsOf = ({ label, productType, unitId, allDayOnly, includeKeywords, excludeKeywords }: FeedInput): FeedSettings => ({
  label,
  productType,
  unitId,
  allDayOnly,
  includeKeywords,
  excludeKeywords,
});

/** Reads the link first: one that is not a calendar is not saved. */
export async function addFeed(
  { db, d1, key, fetch }: Store,
  companyId: string,
  input: FeedInput & { url: string },
  now: Date,
): Promise<FeedResult> {
  const [{ total }] = await db.select({ total: count() }).from(calendarFeed).where(eq(calendarFeed.companyId, companyId));
  if (total >= MAX_FEEDS) return { ok: false, reason: "limit" };
  if (!(await ownUnit(db, companyId, input.unitId))) return { ok: false, reason: "unit" };
  const read = await readFeed(input.url, input, now, { fetch });
  if (!read.ok) return read;

  const id = crypto.randomUUID();
  await db.insert(calendarFeed).values({
    ...settingsOf(input),
    id,
    companyId,
    urlEncrypted: await encryptFeedUrl(key, input.url),
    urlHost: new URL(input.url).host,
    createdAt: now.toISOString(),
  });
  await saveRead(d1, { id, version: 0 }, read, now);
  return { ok: true };
}

/**
 * A new link is saved only if it can be read. Other changes are saved either way; if the filters
 * changed and the calendar can't be read now, the feed says nothing until it can.
 */
export async function updateFeed(
  { db, d1, key, fetch }: Store,
  companyId: string,
  feedId: string,
  input: FeedInput,
  now: Date,
): Promise<FeedResult> {
  const own = and(eq(calendarFeed.id, feedId), eq(calendarFeed.companyId, companyId));
  const [stored] = await db.select().from(calendarFeed).where(own);
  if (!stored) return { ok: false, reason: "missing" };
  if (!(await ownUnit(db, companyId, input.unitId))) return { ok: false, reason: "unit" };

  const url = input.url ?? (await decryptFeedUrl(key, stored.urlEncrypted));
  const read = url ? await readFeed(url, input, now, { fetch }) : ({ ok: false, code: "UNREADABLE" } as const);
  if (input.url && !read.ok) return read;

  const reread =
    input.url !== null ||
    input.allDayOnly !== stored.allDayOnly ||
    input.includeKeywords.join("\n") !== stored.includeKeywords.join("\n") ||
    input.excludeKeywords.join("\n") !== stored.excludeKeywords.join("\n");
  const [updated] = await db
    .update(calendarFeed)
    .set({
      ...settingsOf(input),
      version: sql`${calendarFeed.version} + 1`,
      ...(input.url && { urlEncrypted: await encryptFeedUrl(key, input.url), urlHost: new URL(input.url).host }),
      ...(reread && { lastSuccessAt: null, etag: null, lastModified: null }),
    })
    .where(own)
    .returning({ version: calendarFeed.version });
  if (updated) await saveRead(d1, { id: feedId, version: updated.version }, read, now);
  return { ok: true };
}

/** The link and the busy times go with the row. */
export async function removeFeed(db: Db, companyId: string, feedId: string): Promise<boolean> {
  const removed = await db
    .delete(calendarFeed)
    .where(and(eq(calendarFeed.id, feedId), eq(calendarFeed.companyId, companyId)))
    .returning({ id: calendarFeed.id });
  return removed.length > 0;
}
