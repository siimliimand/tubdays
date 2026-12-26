/**
 * Public directory reads, cached and tagged. Import from here. Server code only.
 *
 * `connection()` keeps every read at request time, so no page is prerendered from the empty
 * database of a build.
 */
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { withAvailabilityKnown } from "@/lib/calendar/queries";
import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";
import { readCompanies, readPlaceContent } from "./read";
import { DIRECTORY_CACHE_TAG, type DirectoryCompany } from "./types";

export { priceFor } from "./price";
export { completeness, rankCompanies } from "./rank";
export * from "./types";

/** Nothing older than an hour is served: writers outside the app can't revalidate the tag. */
const LIFETIME = { stale: 300, revalidate: 1800, expire: 3600 };

async function cachedCompanies(): Promise<DirectoryCompany[]> {
  "use cache";
  cacheTag(DIRECTORY_CACHE_TAG);
  cacheLife(LIFETIME);
  const db = createDb(getBinding("DB"));
  return withAvailabilityKnown(db, await readCompanies(db), new Date());
}

async function cachedPlaceContent(): Promise<Record<string, string>> {
  "use cache";
  cacheTag(DIRECTORY_CACHE_TAG);
  cacheLife(LIFETIME);
  return readPlaceContent(createDb(getBinding("DB")));
}

export async function getDirectoryCompanies(): Promise<DirectoryCompany[]> {
  await connection();
  return cachedCompanies();
}

export async function getDirectoryCompany(slug: string): Promise<DirectoryCompany | null> {
  const companies = await getDirectoryCompanies();
  return companies.find((company) => company.slug === slug) ?? null;
}

export async function getPlaceContent(slug: string): Promise<string | undefined> {
  await connection();
  return (await cachedPlaceContent())[slug];
}
