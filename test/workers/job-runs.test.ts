/** The job records of the operator-summary spec, written by the cron runner. */
import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { jobRun } from "@/lib/db/schema";
import { DAILY_JOBS, runDailyJobs, type DailyJob } from "../../worker/jobs";
import { db, migrate } from "./admin-helpers";

beforeAll(migrate);
beforeEach(async () => {
  await db.delete(jobRun);
  vi.restoreAllMocks();
});

const job = (name: string, run: DailyJob["run"] = async () => {}): DailyJob => ({ name, run });
const fails = (name: string, error: Error) =>
  job(name, async () => {
    throw error;
  });
const run = (jobs: DailyJob[], now = "2027-01-06T01:00:00Z", jobEnv: Cloudflare.Env = env) =>
  runDailyJobs(jobs, { env: jobEnv, now: new Date(now) });
const records = () => db.select().from(jobRun).orderBy(jobRun.name, jobRun.day);

describe("job records", () => {
  it("counts runs and failures per day in Tallinn, keeping only the error's name", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const later = vi.fn(async () => {});
    await run([fails("broken", new TypeError("mari@example.com")), job("next", later)]);
    await run([fails("broken", new RangeError("again"))], "2027-01-06T02:00:00Z");
    await run([job("broken")], "2027-01-06T03:00:00Z");
    // Already 7 January in Tallinn.
    await run([job("broken")], "2027-01-06T22:00:00Z");

    expect(later).toHaveBeenCalledOnce();
    expect(await records()).toEqual([
      {
        name: "broken",
        day: "2027-01-06",
        runs: 3,
        failures: 2,
        lastError: "RangeError",
        lastRunAt: "2027-01-06T03:00:00.000Z",
      },
      { name: "broken", day: "2027-01-07", runs: 1, failures: 0, lastError: null, lastRunAt: "2027-01-06T22:00:00.000Z" },
      { name: "next", day: "2027-01-06", runs: 1, failures: 0, lastError: null, lastRunAt: "2027-01-06T01:00:00.000Z" },
    ]);
  });

  it("runs the jobs also when the record cannot be written", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const first = vi.fn(async () => {});
    const second = vi.fn(async () => {});
    const broken = {
      ...env,
      DB: {
        prepare: () => {
          throw new Error("no database");
        },
      },
    } as unknown as Cloudflare.Env;

    await run([job("first", first), job("second", second)], undefined, broken);

    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
    expect(String(error.mock.calls[0][0])).toContain('"first" was not recorded');
  });

  it("has the summary as the last daily job", () => {
    expect(DAILY_JOBS.at(-1)?.name).toBe("operator-summary");
  });
});
