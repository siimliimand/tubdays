/** Shared setup of the admin tests. All companies here are fictional. */
import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { createDb } from "@/lib/db/client";
import { company } from "@/lib/db/schema";

const files = import.meta.glob<string>("../../migrations/*.sql", { query: "?raw", import: "default", eager: true });
const migrations = Object.entries(files)
  .sort()
  .map(([name, sql]) => ({ name, queries: sql.split("--> statement-breakpoint").map((q) => q.trim()) }));

export const db = createDb(env.DB);
export const migrate = () => applyD1Migrations(env.DB, migrations);
// Children go with their company (ON DELETE CASCADE).
export const reset = () => db.delete(company);

export const row = (slug: string, extra: Partial<typeof company.$inferInsert> = {}) => ({
  id: slug,
  slug,
  name: slug,
  lat: 58.4,
  lng: 26.7,
  createdAt: "2027-01-01T00:00:00.000Z",
  updatedAt: "2027-01-01T00:00:00.000Z",
  ...extra,
});

export function form(fields: Record<string, string | string[] | Blob>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const item of Array.isArray(value) ? value : [value]) data.append(name, item);
  }
  return data;
}

/** A complete, valid submission of the details form. */
export const details = (extra: Record<string, string> = {}) =>
  form({
    name: "Test Tünnirent",
    type: "OU",
    lat: "58,378",
    lng: "26.729",
    status: "unclaimed",
    previousStatus: "unclaimed",
    ...extra,
  });
