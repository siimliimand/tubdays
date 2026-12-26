/** Names of the backup objects and which of them retention removes. */

export const KEEP_DAYS = 90;
export const KEEP_NEWEST = 7;

const NAME = /\/(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z\.sql\.gz$/;

export const backupPrefix = (environment: string) => `d1/${environment}/`;

/** `d1/<environment>/<UTC timestamp>.sql.gz`, without colons so that it also works as a file name. */
export function backupKey(environment: string, at: Date): string {
  return `${backupPrefix(environment)}${at.toISOString().slice(0, 19).replaceAll(":", "-")}Z.sql.gz`;
}

function takenAt(key: string): number | null {
  const match = NAME.exec(key);
  return match ? Date.parse(`${match[1]}T${match[2]}:${match[3]}:${match[4]}Z`) : null;
}

/** Backups older than 90 days, never counting the newest 7. Objects with other names are left alone. */
export function expiredKeys(keys: readonly string[], now: Date): string[] {
  const oldest = now.getTime() - KEEP_DAYS * 24 * 60 * 60 * 1000;
  return keys
    .map((key) => ({ key, at: takenAt(key) }))
    .filter((object): object is { key: string; at: number } => object.at !== null)
    .sort((a, b) => b.at - a.at)
    .slice(KEEP_NEWEST)
    .filter((object) => object.at < oldest)
    .map((object) => object.key);
}
