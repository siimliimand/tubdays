/** Reads the current state, plans the import and applies it through a {@link SqlRunner}. */
import { getTableColumns, getTableName } from "drizzle-orm";
import { parseCompaniesCsv, type ParseResult, type RowError } from "./parse";
import { IMPORT_TABLES, planImport, type DirectoryState, type ImportChanges, type Statement } from "./plan";

/** How the importer reaches D1: `wrangler d1 execute` in the script, the binding in tests. */
export interface SqlRunner {
  /** Runs read queries; one list of rows (keyed by column name) per statement. */
  query(statements: string[]): Promise<Record<string, unknown>[][]>;
  /** Runs writes as one transaction. */
  execute(statements: string[]): Promise<void>;
}

export interface ImportReport extends Omit<ImportChanges, "statements"> {
  rowsRead: number;
  valid: number;
  invalid: number;
  exampleRows: number;
  errors: RowError[];
  /** Statements written, or that a dry run would write. */
  statementCount: number;
}

function literal(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  throw new TypeError(`Can't write ${String(value)} to SQL`);
}

/** `wrangler d1 execute` takes no bound parameters, so they are written into the statement. */
export function toSqlText(statement: Statement): string {
  const { sql, params } = statement.toSQL();
  // Split the template, not the result: values may contain "?" themselves.
  const parts = sql.split("?");
  if (parts.length !== params.length + 1) throw new Error(`Parameter count mismatch in: ${sql}`);
  return parts.reduce((text, part, i) => text + literal(params[i - 1]) + part);
}

export async function loadState(runner: SqlRunner): Promise<DirectoryState> {
  const tables = Object.entries(IMPORT_TABLES);
  const results = await runner.query(tables.map(([, table]) => `select * from "${getTableName(table)}"`));
  return Object.fromEntries(
    tables.map(([name, table], i) => {
      const columns = Object.entries(getTableColumns(table));
      const rows = results[i].map((row) =>
        Object.fromEntries(
          columns.map(([key, column]) => {
            const value = row[column.name];
            return [key, value === null ? null : column.mapFromDriverValue(value)];
          }),
        ),
      );
      return [name, rows];
    }),
  ) as DirectoryState;
}

export async function runImport(
  csv: string | ParseResult,
  runner: SqlRunner,
  { dryRun = false, now = new Date() }: { dryRun?: boolean; now?: Date } = {},
): Promise<ImportReport> {
  const parsed = typeof csv === "string" ? parseCompaniesCsv(csv) : csv;
  const { statements, ...changes } = planImport(parsed.records, await loadState(runner), now);
  if (!dryRun && statements.length) await runner.execute(statements.map(toSqlText));
  return {
    ...changes,
    rowsRead: parsed.rowsRead,
    valid: parsed.records.length,
    invalid: parsed.rowsRead - parsed.records.length - parsed.exampleRows,
    exampleRows: parsed.exampleRows,
    errors: parsed.errors,
    statementCount: statements.length,
  };
}

export function formatReport(report: ImportReport, { dryRun }: { dryRun: boolean }): string {
  const lines = [
    dryRun ? "DRY RUN: nothing was written." : "Import finished.",
    "",
    `Rows read:  ${report.rowsRead}`,
    `Valid:      ${report.valid}`,
    `Invalid:    ${report.invalid}`,
    ...(report.exampleRows ? [`Examples:   ${report.exampleRows} (skipped)`] : []),
    "",
    `Companies ${dryRun ? "to create" : "created"}:   ${report.created.length}`,
    `Companies ${dryRun ? "to update" : "updated"}:   ${report.updated.length}`,
    `Companies unchanged: ${report.unchanged.length}`,
  ];
  const section = (title: string, items: string[]) => {
    if (items.length) lines.push("", `${title}:`, ...items.map((item) => `  ${item}`));
  };
  section(
    "Errors",
    report.errors.map((e) => `row ${e.row}, ${e.column}: ${e.message}`),
  );
  section(
    dryRun ? "New slugs" : "New slugs (copy into the slug column)",
    report.created.map((c) => `row ${c.row}: ${c.slug}  (${c.name})`),
  );
  section(
    "Updates",
    report.updated.map((u) => `row ${u.row}: ${u.slug}: ${u.changes.join(", ")}`),
  );
  section(
    "Skipped fields (the company manages its own data)",
    report.skippedFields.map((s) => `row ${s.row}: ${s.slug}: ${s.field}`),
  );
  section(
    "Skipped companies (removed at their request)",
    report.removed.map((r) => `row ${r.row}: ${r.slug}`),
  );
  return lines.join("\n");
}
