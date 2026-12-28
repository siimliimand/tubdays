import { cleanupAccounts } from "../src/lib/account/cleanup";
import { keepBookings } from "../src/lib/booking/job";
import { purgeOldBlocks } from "../src/lib/booking-setup/purge";
import { flagConflicts } from "../src/lib/calendar-export/job";
import { syncFeeds } from "../src/lib/calendar/sync";
import { runBackup } from "../src/lib/backup/job";
import { createDb } from "../src/lib/db/client";
import { deleteOldInquiries } from "../src/lib/inquiry/retention";
import { snapshotCompanies } from "../src/lib/metrics/snapshot";
import { sendOperatorSummary } from "../src/lib/operator/job";
import { recordRun } from "../src/lib/operator/record";
import { sendStatsEmails } from "../src/lib/outreach/stats-job";
import { cleanupPhotos } from "../src/lib/photos/cleanup";
import { sendReminders } from "../src/lib/reminders/job";

/** Work that a cron runs. A change adds one entry to a list below; the job's code stays in `src/lib/`. */
export interface JobContext {
  env: Cloudflare.Env;
  now: Date;
}

export interface DailyJob {
  name: string;
  run(context: JobContext): Promise<void>;
}

export const DAILY_JOBS: DailyJob[] = [
  { name: "database-backup", run: runBackup },
  { name: "account-cleanup", run: ({ env, now }) => cleanupAccounts(createDb(env.DB), now) },
  { name: "inquiry-retention", run: deleteOldInquiries },
  { name: "statistics-email", run: sendStatsEmails },
  { name: "photo-cleanup", run: cleanupPhotos },
  { name: "company-reminders", run: sendReminders },
  { name: "demand-snapshot", run: snapshotCompanies },
  { name: "booking-block-purge", run: ({ env, now }) => purgeOldBlocks(createDb(env.DB), now) },
  { name: "booking-upkeep", run: keepBookings },
  // Stays last: it reports how the others went. Add new jobs above it.
  { name: "operator-summary", run: (context) => sendOperatorSummary(context, cronJobNames()) },
];

/** The cron expression of the frequent jobs, as in `wrangler.jsonc`. */
export const FREQUENT_CRON = "*/15 * * * *";

/** Run by {@link FREQUENT_CRON}. */
export const FREQUENT_JOBS: DailyJob[] = [
  { name: "calendar-sync", run: (context) => syncFeeds(context) },
  // After the sync, so that it sees the busy times just read.
  { name: "booking-conflicts", run: flagConflicts },
];

/** What the summary expects to have run: every job but itself. */
const cronJobNames = () => ({
  daily: DAILY_JOBS.map((job) => job.name).filter((name) => name !== "operator-summary"),
  frequent: FREQUENT_JOBS.map((job) => job.name),
});

/** The jobs of a cron trigger. Any expression but the frequent one is the daily run. */
export const jobsFor = (cron: string): DailyJob[] => (cron === FREQUENT_CRON ? FREQUENT_JOBS : DAILY_JOBS);

/** Runs the jobs one after another and records each. One that throws is logged and does not stop the rest. */
export async function runDailyJobs(jobs: readonly DailyJob[], context: JobContext): Promise<void> {
  for (const job of jobs) {
    let failure: string | null = null;
    try {
      await job.run(context);
    } catch (error) {
      failure = error instanceof Error ? error.name : typeof error;
      console.error(`Cron job "${job.name}" failed`, error);
    }
    try {
      await recordRun(context.env.DB, job.name, context.now, failure);
    } catch (error) {
      console.error(`Cron job "${job.name}" was not recorded`, error);
    }
  }
}
