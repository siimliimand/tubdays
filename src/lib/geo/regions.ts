/** The places of the home page in four regions. Counties as in the statistical regions, with the islands in the west. */
import { PLACES } from "@/data/places-ee";
import type { CountyCode } from "./types";

const REGIONS = {
  north: ["EE-37"],
  south: ["EE-50", "EE-64", "EE-79", "EE-81", "EE-84", "EE-87"],
  west: ["EE-39", "EE-56", "EE-68", "EE-74"],
  east: ["EE-45", "EE-52", "EE-60", "EE-71"],
} as const satisfies Record<string, readonly CountyCode[]>;

export type Region = keyof typeof REGIONS;

/** Mostly in Lääne-Viru, but known as the north coast. */
const NORTH_COAST = "lahemaa";

const ORDER = ["town", "area", "county"];

/** Every place once: towns first, then holiday areas and counties. */
export function placesByRegion() {
  return (Object.keys(REGIONS) as Region[]).map((region) => {
    const counties: readonly CountyCode[] = REGIONS[region];
    return {
      region,
      places: PLACES.filter((place) =>
        place.slug === NORTH_COAST ? region === "north" : counties.includes(place.countyCode),
      ).sort(
        (a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type),
      ),
    };
  });
}
