import { PLACES } from "@/data/places-ee";
import { distanceKm } from "./distance";
import type { CountyCode, CustomerPoint, Place, PlaceType, Point } from "./types";

function nearest(point: Point, places: readonly Place[]): Place | undefined {
  let best: Place | undefined;
  let bestKm = Infinity;
  for (const place of places) {
    const km = distanceKm(point, place);
    if (km < bestKm) [best, bestKm] = [place, km];
  }
  return best;
}

/** The place of the given type closest to the point (by its centre, not its boundary). */
export function nearestPlace(point: Point, type: PlaceType, places: readonly Place[] = PLACES): Place | undefined {
  return nearest(point, places.filter((place) => place.type === type));
}

/**
 * The point's county: from the address search when known, otherwise that of the nearest town or
 * county point. The fallback is an estimate and can be wrong near county borders.
 */
export function countyOf(point: CustomerPoint): CountyCode {
  return point.countyCode ?? nearest(point, PLACES.filter((place) => place.type !== "area"))!.countyCode;
}
