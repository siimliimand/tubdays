/**
 * Seeds the `place` table from src/data/places-ee.ts.
 *
 *   npm run seed:places -- --env local|staging|production [--dry-run]
 */
import { parseArgs } from "node:util";
import { PLACES } from "../../src/data/places-ee";
import { seedPlaces } from "../../src/lib/db/import/places";
import { wranglerRunner } from "./wrangler";

const USAGE = "Usage: npm run seed:places -- --env local|staging|production [--dry-run] [--persist-to <dir>]";
const ENVIRONMENTS = ["local", "staging", "production"];

async function main() {
  const { values } = parseArgs({
    options: {
      env: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      "persist-to": { type: "string" },
    },
  });
  const { env, "dry-run": dryRun, "persist-to": persistTo } = values;
  if (!env || !ENVIRONMENTS.includes(env) || (persistTo && env !== "local")) throw new Error(USAGE);

  const report = await seedPlaces(PLACES, wranglerRunner(env, persistTo), { dryRun });
  console.log(
    `${dryRun ? "DRY RUN: nothing was written. " : ""}Places: ${report.created.length} new, ` +
      `${report.updated.length} changed, ${report.unchanged} unchanged.`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
