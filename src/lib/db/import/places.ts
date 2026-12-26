/**
 * Seeds the `place` table from the curated dataset, upserting by slug. `contentMd` (town page
 * text) isn't in the dataset and is never touched. Places no longer in the dataset are kept.
 */
import { drizzle } from "drizzle-orm/sqlite-proxy";
import type { Place } from "../../geo/types";
import { place } from "../schema";
import { toSqlText, type SqlRunner } from "./run";

export interface SeedReport {
  created: string[];
  updated: string[];
  unchanged: number;
}

/** Only builds statements; running them is the runner's job. */
const build = drizzle(async () => ({ rows: [] }));

export async function seedPlaces(
  places: readonly Place[],
  runner: SqlRunner,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<SeedReport> {
  const [rows] = await runner.query(['select * from "place"']);
  const existing = new Map(rows.map((row) => [row.slug, row]));
  const report: SeedReport = { created: [], updated: [], unchanged: 0 };

  const statements = places.flatMap(({ slug, name, type, countyCode, lat, lng, geojson }) => {
    const values = { name, type, countyCode, lat, lng, geojson: geojson ? JSON.stringify(geojson) : null };
    const found = existing.get(slug);
    if (
      found &&
      found.name === values.name &&
      found.type === values.type &&
      found.county_code === values.countyCode &&
      found.lat === values.lat &&
      found.lng === values.lng &&
      found.geojson === values.geojson
    ) {
      report.unchanged += 1;
      return [];
    }
    report[found ? "updated" : "created"].push(slug);
    return [
      build
        .insert(place)
        .values({ slug, ...values })
        .onConflictDoUpdate({ target: place.slug, set: values }),
    ];
  });

  if (!dryRun && statements.length) await runner.execute(statements.map(toSqlText));
  return report;
}
