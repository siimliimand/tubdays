/**
 * The daily email to the operator, to the `OPERATOR_EMAIL` secret. It is the last of `DAILY_JOBS`, so
 * it sees how the others went. Nothing it reads for the email identifies a company or a person.
 */
import { and, count, eq, gte, inArray, or } from "drizzle-orm";
import { appOrigin } from "@/lib/account/mail";
import { todayInTallinn } from "@/lib/admin/dates";
import { stalePrices } from "@/lib/admin/reports";
import { TRUST_MS } from "@/lib/calendar/availability";
import { createDb } from "@/lib/db/client";
import { calendarFeed, claimRequest, company, inquiry } from "@/lib/db/schema";
import { createSender } from "@/lib/email";
import { deliveryAddress } from "@/lib/email/recipient";
import { addDays } from "@/lib/pricing";
import { attentionItems, isMonday, summaryEmail, type Facts, type JobRecord, type WeekCounts } from "./summary";

/** How long the job records are kept. */
export const RECORD_KEEP_DAYS = 90;

const DAY_MS = 24 * 3600 * 1000;

/** The names of the cron jobs: what should have run. */
export interface CronJobs {
  daily: readonly string[];
  /** Expected only while there are calendars to read. */
  frequent: readonly string[];
}

type SummaryDb = ReturnType<typeof createDb>;

export async function sendOperatorSummary(
  { env, now }: { env: Cloudflare.Env; now: Date },
  jobs: CronJobs,
): Promise<void> {
  // First, so that records are deleted also where nothing is sent.
  await env.DB.prepare("delete from job_run where day < ?1")
    .bind(addDays(todayInTallinn(now), -RECORD_KEEP_DAYS))
    .run();

  const recipient = (env as { OPERATOR_EMAIL?: string }).OPERATOR_EMAIL?.trim();
  const to = recipient ? deliveryAddress(env, recipient) : null;
  if (!to) {
    console.log(`No operator summary: ${recipient ? "EMAIL_TEST_RECIPIENT" : "OPERATOR_EMAIL"} is not set`);
    return;
  }

  const db = createDb(env.DB);
  const facts = await readFacts(env.DB, db, jobs, now);
  const week = isMonday(now) ? await weekCounts(db, now) : null;
  const email = summaryEmail(attentionItems(facts, now), week, appOrigin(env.ENVIRONMENT, null));
  if (!email) return;
  await createSender(env)({
    to,
    subject: `[portal ${env.ENVIRONMENT}] ${email.subject}`,
    text: email.text,
    tag: "operator-summary",
  });
}

async function readFacts(d1: D1Database, db: SummaryDb, jobs: CronJobs, now: Date): Promise<Facts> {
  const since = new Date(now.getTime() - DAY_MS).toISOString();
  const [records, requests, [unsent], feeds] = await Promise.all([
    d1
      .prepare("select name, day, failures, last_error as lastError, last_run_at as lastRunAt from job_run")
      .all<JobRecord>(),
    db
      .select({ kind: claimRequest.kind, createdAt: claimRequest.createdAt })
      .from(claimRequest)
      .where(and(eq(claimRequest.status, "pending"), inArray(claimRequest.kind, ["manual", "removal"]))),
    db
      .select({ count: count() })
      .from(inquiry)
      .where(and(eq(inquiry.status, "failed"), gte(inquiry.createdAt, since))),
    // Only these are read by the calendar job.
    db
      .select({ lastSuccessAt: calendarFeed.lastSuccessAt, createdAt: calendarFeed.createdAt })
      .from(calendarFeed)
      .innerJoin(company, eq(company.id, calendarFeed.companyId))
      .where(eq(company.status, "claimed")),
  ]);
  const made = (kind: "manual" | "removal") => requests.filter((r) => r.kind === kind).map((r) => r.createdAt);

  return {
    records: records.results,
    expected: [...jobs.daily, ...(feeds.length > 0 ? jobs.frequent : [])],
    removals: made("removal"),
    manualClaims: made("manual"),
    unsentInquiries: unsent.count,
    // A new calendar has until a day after it was added.
    silentFeeds: feeds.filter((feed) => now.getTime() - Date.parse(feed.lastSuccessAt ?? feed.createdAt) > TRUST_MS)
      .length,
  };
}

async function weekCounts(db: SummaryDb, now: Date): Promise<WeekCounts> {
  const since = new Date(now.getTime() - 7 * DAY_MS).toISOString();
  const [[inquiries], [claims], prices] = await Promise.all([
    db.select({ count: count() }).from(inquiry).where(gte(inquiry.createdAt, since)),
    // A code claim is only a request once the code was entered; unused ones are deleted after a day.
    db
      .select({ count: count() })
      .from(claimRequest)
      .where(
        and(
          gte(claimRequest.createdAt, since),
          or(eq(claimRequest.kind, "manual"), and(eq(claimRequest.kind, "code"), eq(claimRequest.status, "approved"))),
        ),
      ),
    stalePrices(db, todayInTallinn(now)),
  ]);
  const hidden = prices.filter((price) => price.hidden).length;
  return { inquiries: inquiries.count, claims: claims.count, pricesDue: prices.length - hidden, pricesHidden: hidden };
}
