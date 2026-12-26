import { drizzle } from "drizzle-orm/d1";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import * as schema from "./schema";

/** Any async SQLite Drizzle database with this schema. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = BaseSQLiteDatabase<"async", any, typeof schema>;

/** @example const db = createDb(getBinding("DB")); */
export function createDb(d1: D1Database) {
  return drizzle(d1, { schema });
}
