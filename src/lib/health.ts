export type CheckResult = "ok" | "fail";

export interface HealthReport {
  status: "ok" | "degraded";
  checks: { d1: CheckResult; r2: CheckResult; kv: CheckResult; email: CheckResult };
}

export interface HealthEnv {
  DB?: D1Database;
  FILES?: R2Bucket;
  CACHE?: KVNamespace;
  EMAIL?: SendEmail;
}

const PROBE_KEY = "__health__";

async function probe(fn: () => Promise<unknown> | unknown): Promise<CheckResult> {
  try {
    await fn();
    return "ok";
  } catch {
    return "fail"; // details deliberately not exposed
  }
}

/** Checks each binding. Never throws and never returns data or error messages. */
export async function checkHealth(env: HealthEnv): Promise<HealthReport> {
  const [d1, r2, kv, email] = await Promise.all([
    probe(() => env.DB!.prepare("select 1").first()),
    probe(() => env.FILES!.head(PROBE_KEY)), // null (not found) is healthy
    probe(() => env.CACHE!.get(PROBE_KEY)),
    probe(() => {
      if (!env.EMAIL) throw new Error("missing");
    }),
  ]);
  const checks = { d1, r2, kv, email };
  const healthy = Object.values(checks).every((c) => c === "ok");
  return { status: healthy ? "ok" : "degraded", checks };
}
