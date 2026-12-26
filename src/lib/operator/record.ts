/** The `job_run` records: one row per cron job and Tallinn day. */
// Relative imports: the Worker entry loads this file.
import { todayInTallinn } from "../admin/dates";

/**
 * Counts one run. `errorName` is `null` when it succeeded. Only the name of an error is stored:
 * a message could quote the data the job was working on.
 */
export async function recordRun(d1: D1Database, name: string, now: Date, errorName: string | null): Promise<void> {
  await d1
    .prepare(
      `insert into job_run (name, day, runs, failures, last_error, last_run_at) values (?1, ?2, 1, ?3, ?4, ?5)
       on conflict (name, day) do update set
         runs = runs + 1,
         failures = failures + excluded.failures,
         last_error = coalesce(excluded.last_error, last_error),
         last_run_at = excluded.last_run_at`,
    )
    .bind(name, todayInTallinn(now), errorName === null ? 0 : 1, errorName, now.toISOString())
    .run();
}
