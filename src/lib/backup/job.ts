/** The daily database export to the private `BACKUPS` bucket. Registered in `worker/jobs.ts`. */
import { createSender } from "../email";
import { backupKey, backupPrefix, expiredKeys } from "./objects";
import { formatBackup, quoteName, type Row } from "./sql";

/** SQLite's and D1's own tables, and the short-lived login secrets. */
const EXCLUDED = /^(sqlite_|_cf_|d1_migrations$|session$|login_token$)/;

/** The export is built in memory, so someone should look before it gets large. */
const SIZE_WARNING_BYTES = 50 * 1024 * 1024;

type BackupEnv = Cloudflare.Env & { ALERT_EMAIL?: string };

export async function runBackup({ env, now }: { env: BackupEnv; now: Date }): Promise<void> {
  try {
    const { key, bytes } = await exportDatabase(env, now);
    console.log(`Database backup ${key}: ${bytes} bytes before compression`);
    await deleteExpired(env, now);
    if (bytes > SIZE_WARNING_BYTES) {
      await alert(env, "Database backup is getting large", `${key} is ${bytes} bytes before compression.`);
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await alert(env, "Database backup failed", `The backup of ${now.toISOString()} failed: ${reason}`);
    throw error;
  }
}

async function exportDatabase(env: BackupEnv, now: Date) {
  const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY rowid").all<{
    name: string;
  }>();
  const names = results.map((table) => table.name).filter((name) => !EXCLUDED.test(name));

  // One batch is one transaction, so the tables agree with each other.
  const [migrations, ...tables] = await env.DB.batch<Row>(
    ["SELECT name FROM d1_migrations ORDER BY id", ...names.map((name) => `SELECT * FROM ${quoteName(name)}`)].map(
      (query) => env.DB.prepare(query),
    ),
  );
  const sql = new TextEncoder().encode(
    formatBackup({
      createdAt: now,
      migrations: migrations.results.map((row) => String(row.name)),
      tables: names.map((name, i) => ({ name, rows: tables[i].results })),
    }),
  );

  const gzip = new Blob([sql]).stream().pipeThrough(new CompressionStream("gzip"));
  const key = backupKey(env.ENVIRONMENT, now);
  await env.BACKUPS.put(key, await new Response(gzip).arrayBuffer());
  return { key, bytes: sql.byteLength };
}

async function deleteExpired(env: BackupEnv, now: Date): Promise<void> {
  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await env.BACKUPS.list({ prefix: backupPrefix(env.ENVIRONMENT), cursor });
    keys.push(...page.objects.map((object) => object.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  const expired = expiredKeys(keys, now);
  // R2 deletes at most 1000 keys in one call.
  for (let i = 0; i < expired.length; i += 1000) await env.BACKUPS.delete(expired.slice(i, i + 1000));
}

/** Emails `ALERT_EMAIL` when it is set. A failure to send is logged and does not hide the first error. */
async function alert(env: BackupEnv, subject: string, text: string): Promise<void> {
  console.error(`${subject}: ${text}`);
  if (!env.ALERT_EMAIL) return;
  try {
    await createSender(env)({
      to: env.ALERT_EMAIL,
      subject: `[portal ${env.ENVIRONMENT}] ${subject}`,
      text,
      tag: "backup-alert",
    });
  } catch (error) {
    console.error("Could not send the backup alert", error);
  }
}
