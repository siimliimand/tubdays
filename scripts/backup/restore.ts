/**
 * Loads a backup into an empty database that has the migrations applied (docs/setup.md, "Backups").
 *
 *   npx tsx scripts/backup/restore.ts <file.sql.gz> [--env local|staging|production] [--persist-to <dir>]
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { gunzipSync } from "node:zlib";
import { quoteName, splitStatements, tablesOf } from "../../src/lib/backup/sql";
import { wranglerRunner } from "../import/wrangler";

async function main() {
  const { values, positionals } = parseArgs({
    options: { env: { type: "string", default: "local" }, "persist-to": { type: "string" } },
    allowPositionals: true,
  });
  const [file] = positionals;
  if (!file || !["local", "staging", "production"].includes(values.env)) {
    throw new Error("Usage: restore.ts <file.sql.gz> [--env local|staging|production] [--persist-to <dir>]");
  }
  const bytes = readFileSync(file);
  // A browser or proxy may already have unpacked the download.
  const sql = (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString("utf8");

  const runner = wranglerRunner(values.env, values["persist-to"]);
  const tables = tablesOf(sql);
  const counts = await runner.query(tables.map((table) => `SELECT count(*) AS n FROM ${quoteName(table)}`));
  const filled = tables.filter((_, i) => Number(counts[i][0].n) > 0);
  if (filled.length) throw new Error(`Restore only into an empty database. These tables have rows: ${filled.join(", ")}`);

  await runner.execute(splitStatements(sql));
  console.log(`Restored ${tables.length} tables into the ${values.env} database.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
