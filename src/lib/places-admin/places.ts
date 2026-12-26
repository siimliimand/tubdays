/** What the admin's place pages read and write. */
import type { Db } from "@/lib/db/client";
import { place as placeTable } from "@/lib/db/schema";
import { message } from "@/lib/directory/format";
import { companiesServing } from "@/lib/directory/places";
import { priceFor } from "@/lib/directory/price";
import { readPlaceContent } from "@/lib/directory/read";
import type { DirectoryCompany } from "@/lib/directory/types";
import { PLACES, type Place } from "@/lib/geo";
import type { LocalDate } from "@/lib/pricing";
import { cleanText, findDuplicate, MAX_TEXT_LENGTH } from "./rules";

export interface PlaceRow {
  place: Place;
  companyCount: number;
  hasText: boolean;
}

/** Towns that still need a text come first, then other places without one; most companies first. */
export function placeRows(companies: DirectoryCompany[], texts: Record<string, string>): PlaceRow[] {
  const group = ({ place, hasText }: PlaceRow) => (hasText ? 2 : place.type === "town" ? 0 : 1);
  return PLACES.map((place) => ({
    place,
    companyCount: companiesServing(companies, place).length,
    hasText: Object.hasOwn(texts, place.slug),
  })).sort(
    (a, b) => group(a) - group(b) || b.companyCount - a.companyCount || a.place.name.localeCompare(b.place.name, "et"),
  );
}

/** The figures the public page shows for a place, so the writer doesn't have to look them up. */
export function placeFacts(companies: DirectoryCompany[], place: Place, now: LocalDate) {
  const serving = companiesServing(companies, place);
  const prices = serving.flatMap(({ company }) => {
    const price = priceFor(company, now);
    return price.kind === "from" ? [price.amount] : [];
  });
  const [nearest] = [...serving].sort((a, b) => a.distanceKm! - b.distanceKm!);

  return {
    companyCount: serving.length,
    lowestPrice: prices.length ? Math.min(...prices) : undefined,
    nearest: nearest && { name: nearest.company.name, km: Math.round(nearest.distanceKm!) },
    selfPickupCount: serving.filter(({ company }) => company.selfPickup).length,
  };
}

export type SaveResult = { ok: true } | { ok: false; field: "text" | "form"; error: string };

/** Saves or, when blank, clears the text of one place. */
export async function writePlaceText(db: Db, slug: string, input: string): Promise<SaveResult> {
  const place = PLACES.find((p) => p.slug === slug);
  if (!place) return { ok: false, field: "form", error: message("places.error.unknown") };

  const text = cleanText(input);
  if (text.length > MAX_TEXT_LENGTH) {
    return { ok: false, field: "text", error: message("places.error.tooLong", { max: MAX_TEXT_LENGTH }) };
  }

  if (text) {
    const texts = await readPlaceContent(db);
    const others = PLACES.flatMap((other) =>
      other.slug !== slug && Object.hasOwn(texts, other.slug) ? [{ name: other.name, text: texts[other.slug] }] : [],
    );
    const duplicate = findDuplicate({ name: place.name, text }, others);
    if (duplicate) {
      return { ok: false, field: "text", error: message("places.error.duplicate", { place: duplicate.name }) };
    }
  }

  const { name, type, countyCode, lat, lng, geojson } = place;
  const contentMd = text || null;
  // Inserts too, so that saving works before the places have been seeded.
  await db
    .insert(placeTable)
    .values({ slug, name, type, countyCode, lat, lng, geojson: geojson && JSON.stringify(geojson), contentMd })
    .onConflictDoUpdate({ target: placeTable.slug, set: { contentMd } });
  return { ok: true };
}
