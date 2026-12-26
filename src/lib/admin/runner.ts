import type { SqlRunner } from "@/lib/db/import/run";

/**
 * The importer over the D1 binding. A `batch` is one transaction and counts as a single query towards
 * the per-request limit, so a large file fits.
 */
export function d1Runner(d1: D1Database): SqlRunner {
  const batch = (statements: string[]) =>
    d1.batch<Record<string, unknown>>(statements.map((statement) => d1.prepare(statement)));
  return {
    async query(statements) {
      return (await batch(statements)).map(({ results }) => results);
    },
    async execute(statements) {
      await batch(statements);
    },
  };
}
