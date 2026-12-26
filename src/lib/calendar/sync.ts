/**
 * The frequent job: reads the calendars of claimed companies, least recently tried first. Nothing
 * here logs a link, and a failed read keeps the busy times from before.
 */
import { todayInTallinn } from "@/lib/admin/dates";
import { decryptFeedUrl, importFeedKey } from "./crypto";
import { readFeed, type FeedRead, type Send } from "./read-feed";

export const FEEDS_PER_RUN = 20;
/**
 * A cron that runs more often than hourly gets 30 s of CPU time (Workers Paid, checked 2026-12).
 * A Worker can't read its CPU time, and its clock stands still until the next I/O, so the time from
 * the end of a fetch to the end of the write is what a feed is counted as.
 */
export const WORK_BUDGET_MS = 15_000;

export interface FeedRow {
  id: string;
  version: number;
  url_encrypted: string;
  all_day_only: number;
  include_keywords: string;
  exclude_keywords: string;
  etag: string | null;
  last_modified: string | null;
  window_from: string | null;
}

/** Statements that do nothing if the feed was edited or removed while it was being read. */
const UNCHANGED = "exists (select 1 from calendar_feed where id = ?1 and version = ?2)";

/** Stores the outcome of a read in one transaction. */
export async function saveRead(
  d1: D1Database,
  feed: { id: string; version: number },
  read: FeedRead,
  now: Date,
): Promise<void> {
  const at = now.toISOString();
  const update = (set: string, ...values: unknown[]) =>
    d1
      .prepare(`update calendar_feed set ${set} where id = ?1 and version = ?2`)
      .bind(feed.id, feed.version, ...values);

  if (!read.ok) {
    await update("last_attempt_at = ?3, error_code = ?4", at, read.code).run();
  } else if (read.notModified) {
    await update("last_attempt_at = ?3, last_success_at = ?3, error_code = null", at).run();
  } else {
    await d1.batch([
      d1.prepare(`delete from busy_interval where feed_id = ?1 and ${UNCHANGED}`).bind(feed.id, feed.version),
      // One statement whatever the number of times: D1 allows only 100 bound parameters.
      d1
        .prepare(
          `insert into busy_interval (feed_id, start_ms, end_ms)
           select ?1, json_extract(value, '$[0]'), json_extract(value, '$[1]') from json_each(?3)
           where ${UNCHANGED}`,
        )
        .bind(feed.id, feed.version, JSON.stringify(read.busy.map(({ start, end }) => [start, end]))),
      update(
        `last_attempt_at = ?3, last_success_at = ?3, error_code = null, has_warnings = ?4,
         window_from = ?5, window_until = ?6, etag = ?7, last_modified = ?8`,
        at,
        read.hasWarnings ? 1 : 0,
        read.windowFrom,
        read.windowUntil,
        read.etag,
        read.lastModified,
      ),
    ]);
  }
}

export interface SyncOptions {
  fetch?: Send;
  /** For tests. */
  clock?: () => number;
}

export async function syncFeeds(
  { env, now }: { env: Cloudflare.Env; now: Date },
  { fetch, clock = Date.now }: SyncOptions = {},
): Promise<void> {
  const d1 = env.DB;
  const { results } = await d1
    .prepare(
      `select f.id, f.version, f.url_encrypted, f.all_day_only, f.include_keywords, f.exclude_keywords,
              f.etag, f.last_modified, f.window_from
       from calendar_feed f join company c on c.id = f.company_id
       where c.status = 'claimed'
       order by f.last_attempt_at, f.id limit ?1`,
    )
    .bind(FEEDS_PER_RUN)
    .all<FeedRow>();
  if (!results.length) return;

  const key = await importFeedKey((env as { FEED_KEY?: string }).FEED_KEY);
  const today = todayInTallinn(now);
  let worked = 0;

  for (const feed of results) {
    if (worked >= WORK_BUDGET_MS) break;
    try {
      // Written first, so that a feed that ends the run doesn't stay at the head of the queue.
      await d1.prepare("update calendar_feed set last_attempt_at = ?2 where id = ?1").bind(feed.id, now.toISOString()).run();
      let started = clock();
      const url = await decryptFeedUrl(key, feed.url_encrypted);
      // "Not modified" keeps the days read before, so ask for the whole calendar once a day.
      const current = feed.window_from === today;
      const read: FeedRead = url
        ? await readFeed(
            url,
            {
              allDayOnly: Boolean(feed.all_day_only),
              includeKeywords: JSON.parse(feed.include_keywords),
              excludeKeywords: JSON.parse(feed.exclude_keywords),
            },
            now,
            {
              etag: current ? feed.etag : null,
              lastModified: current ? feed.last_modified : null,
              fetch,
              onFetched: () => (started = clock()),
            },
          )
        : { ok: false, code: "UNREADABLE" };
      await saveRead(d1, feed, read, now);
      worked += clock() - started;
    } catch (error) {
      // The name only: a message could quote what was being read.
      console.error(`Calendar feed ${feed.id} failed`, error instanceof Error ? error.name : "unknown");
    }
  }
}
