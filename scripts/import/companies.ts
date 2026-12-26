/**
 * Imports the research CSV (docs/data/README.md) into D1.
 *
 *   npm run import:companies -- <file.csv> --env local|staging|production [--dry-run]
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { formatReport, runImport } from "../../src/lib/db/import/run";
import { wranglerRunner } from "./wrangler";

const USAGE =
  "Usage: npm run import:companies -- <file.csv> --env local|staging|production [--dry-run] [--persist-to <dir>]";
const ENVIRONMENTS = ["local", "staging", "production"];

function options() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      env: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      // Local only: keep the emulated database somewhere other than .wrangler/.
      "persist-to": { type: "string" },
    },
  });
  const { env, "dry-run": dryRun, "persist-to": persistTo } = values;
  if (positionals.length !== 1 || !env || !ENVIRONMENTS.includes(env) || (persistTo && env !== "local")) {
    throw new Error(USAGE);
  }
  return { file: positionals[0], env, dryRun, persistTo };
}

async function main() {
  const { file, env, dryRun, persistTo } = options();
  const csv = readFileSync(file, "utf8");
  if (csv.includes("\uFFFD")) throw new Error(`${file} is not UTF-8. Export it again as "CSV UTF-8".`);

  const report = await runImport(csv, wranglerRunner(env, persistTo), { dryRun });
  console.log(formatReport(report, { dryRun }));
  // Valid rows are imported anyway; the exit code says some rows need fixing.
  if (report.errors.length) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
