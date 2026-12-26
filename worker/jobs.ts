import { cleanupAccounts } from "../src/lib/account/cleanup";
import { runBackup } from "../src/lib/backup/job";
import { createDb } from "../src/lib/db/client";
import { deleteOldInquiries } from "../src/lib/inquiry/retention";

/** Work that the daily cron runs. A change adds one entry to {@link DAILY_JOBS}; the job's code stays in `src/lib/`. */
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
];

/** Runs the jobs one after another. One that throws is logged and does not stop the rest. */
export async function runDailyJobs(jobs: readonly DailyJob[], context: JobContext): Promise<void> {
  for (const job of jobs) {
    try {
      await job.run(context);
    } catch (error) {
      console.error(`Daily job "${job.name}" failed`, error);
    }
  }
}
