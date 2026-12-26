/** Which companies a place page lists. */
import { countyOf, coverage, PLACES, SLUG_REDIRECTS, type CustomerPoint, type Place } from "@/lib/geo";
import { rankCompanies } from "./rank";
import type { DirectoryCompany, RankedCompany } from "./types";

export function placePoint({ lat, lng, countyCode }: Place): CustomerPoint {
  return { lat, lng, countyCode };
}

/**
 * Companies that deliver to the place's point, in best-match order. A county page also lists the
 * companies based in the county.
 */
export function companiesServing(companies: DirectoryCompany[], place: Place): RankedCompany[] {
  const point = placePoint(place);
  return rankCompanies(
    companies.filter(
      (company) =>
        coverage(point, company).covered || (place.type === "county" && countyOf(company.base) === place.countyCode),
    ),
    point,
  );
}

/** Places whose page has at least one company. The others are `noindex`. */
export function placesWithCompanies(companies: DirectoryCompany[]): { place: Place; companies: RankedCompany[] }[] {
  return PLACES.flatMap((place) => {
    const serving = companiesServing(companies, place);
    return serving.length > 0 ? [{ place, companies: serving }] : [];
  });
}

/** What a `/tynni-rent/<slug>` request stands for. */
export function resolvePlace(
  slug: string,
  redirects: Readonly<Record<string, string>> = SLUG_REDIRECTS,
): { place: Place } | { redirect: string } | undefined {
  if (Object.hasOwn(redirects, slug)) return { redirect: redirects[slug] };
  const place = PLACES.find((p) => p.slug === slug);
  return place && { place };
}
