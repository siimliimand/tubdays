import type { BBox, Point } from "./types";

export const EARTH_RADIUS_KM = 6371.0088;

const toRad = (degrees: number) => (degrees * Math.PI) / 180;
const toDeg = (radians: number) => (radians * 180) / Math.PI;

/** Straight-line (great-circle) distance in kilometres, by the haversine formula. */
export function distanceKm(a: Point, b: Point): number {
  const h =
    Math.sin(toRad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(toRad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * A box containing every point within `radiusKm` of `center`, for a cheap SQL prefilter.
 * It also contains points farther away, so check {@link distanceKm} afterwards.
 * Near the poles or the antimeridian it widens to all longitudes.
 */
export function bboxAround(center: Point, radiusKm: number): BBox {
  // Slightly larger than the exact value so that rounding never drops a point on the edge.
  const angle = (radiusKm / EARTH_RADIUS_KM) * (1 + 1e-9) + 1e-9;
  const minLat = center.lat - toDeg(angle);
  const maxLat = center.lat + toDeg(angle);
  const allLng = { minLng: -180, maxLng: 180 };

  if (minLat <= -90 || maxLat >= 90) {
    return { minLat: Math.max(minLat, -90), maxLat: Math.min(maxLat, 90), ...allLng };
  }
  const dLng = toDeg(Math.asin(Math.min(1, Math.sin(angle) / Math.cos(toRad(center.lat)))));
  const minLng = center.lng - dLng;
  const maxLng = center.lng + dLng;
  return minLng < -180 || maxLng > 180 ? { minLat, maxLat, ...allLng } : { minLat, maxLat, minLng, maxLng };
}
