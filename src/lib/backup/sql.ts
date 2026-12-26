/** The SQL dialect of a backup file: data only, for an empty database that has the migrations applied. */

/** D1 rejects statements over 100 KB, so longer values are put together in pieces before their INSERT. */
const INLINE_LIMIT = 4_000;
const CHUNK = 8_000;
const LONG_VALUES = '"_restore_value"';

export type Row = Record<string, unknown>;

export const quoteName = (name: string) => `"${name.replaceAll('"', '""')}"`;

const hex = (bytes: ArrayLike<number>) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const quoteText = (text: string) => `'${text.replaceAll("'", "''")}'`;

export function quoteValue(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") {
    if (Number.isNaN(value)) return "NULL";
    if (!Number.isFinite(value)) return value > 0 ? "9e999" : "-9e999";
    return String(value);
  }
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "string") {
    // A literal cannot hold a NUL character.
    return value.includes("\0") ? `CAST(X'${hex(new TextEncoder().encode(value))}' AS TEXT)` : quoteText(value);
  }
  // D1 returns a BLOB as an array of bytes.
  if (value instanceof ArrayBuffer) return `X'${hex(new Uint8Array(value))}'`;
  if (Array.isArray(value)) return `X'${hex(value)}'`;
  throw new TypeError(`Cannot write a ${typeof value} to SQL`);
}

/** The statements that restore the rows of one table, without the trailing semicolons. */
export function insertStatements(table: string, rows: readonly Row[]): string[] {
  const statements: string[] = [];
  for (const row of rows) {
    const long: string[] = [];
    const values = Object.values(row).map((value) => {
      if (typeof value !== "string" || value.length <= INLINE_LIMIT || value.includes("\0")) return quoteValue(value);
      const id = long.length;
      long.push(`CREATE TABLE IF NOT EXISTS ${LONG_VALUES} (id INTEGER PRIMARY KEY, value TEXT)`);
      statements.push(long[id], `INSERT OR REPLACE INTO ${LONG_VALUES} VALUES (${id}, '')`);
      for (const piece of chunks(value)) {
        statements.push(`UPDATE ${LONG_VALUES} SET value = value || ${quoteText(piece)} WHERE id = ${id}`);
      }
      return `(SELECT value FROM ${LONG_VALUES} WHERE id = ${id})`;
    });
    const columns = Object.keys(row).map(quoteName).join(", ");
    statements.push(`INSERT INTO ${quoteName(table)} (${columns}) VALUES (${values.join(", ")})`);
    if (long.length) statements.push(`DROP TABLE ${LONG_VALUES}`);
  }
  return statements;
}

/** Cuts by code point, so a surrogate pair is never split. */
function* chunks(text: string): Generator<string> {
  let piece = "";
  for (const char of text) {
    piece += char;
    if (piece.length >= CHUNK) {
      yield piece;
      piece = "";
    }
  }
  if (piece) yield piece;
}

/** Splits a backup file into its statements, leaving out comments. */
export function splitStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  for (const [token] of sql.matchAll(/'[^']*'|"[^"]*"|--[^\n]*|;|[^'";-]+|[\s\S]/g)) {
    if (token.startsWith("--")) continue;
    if (token !== ";") current += token;
    else {
      if (current.trim()) statements.push(current.trim());
      current = "";
    }
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

/** The whole file. The comment header is read back by `scripts/backup/restore.ts`. */
export function formatBackup(input: {
  createdAt: Date;
  migrations: readonly string[];
  tables: readonly { name: string; rows: readonly Row[] }[];
}): string {
  const header = [
    `-- Portal database backup, ${input.createdAt.toISOString()}`,
    `-- migrations: ${input.migrations.join(", ")}`,
    `-- tables: ${input.tables.map((table) => table.name).join(", ")}`,
  ];
  const statements = input.tables.flatMap((table) => insertStatements(table.name, table.rows));
  return [...header, "PRAGMA defer_foreign_keys = true;", ...statements.map((s) => `${s};`), ""].join("\n");
}

export function tablesOf(backup: string): string[] {
  const list = /^-- tables: (.*)$/m.exec(backup)?.[1];
  if (list === undefined) throw new Error("Not a portal backup: the `-- tables:` header is missing");
  return list.split(", ").filter(Boolean);
}
