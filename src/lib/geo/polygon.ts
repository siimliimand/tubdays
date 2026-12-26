import type { GeoJSONArea, Point, Ring } from "./types";

/** Ray casting. Works whether or not the ring repeats its first position at the end. */
function inRing({ lat, lng }: Point, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Whether the point is inside a GeoJSON Polygon or MultiPolygon, holes excluded.
 * A point exactly on an edge may count either way.
 */
export function pointInGeoJSON(point: Point, area: GeoJSONArea): boolean {
  const polygons = area.type === "Polygon" ? [area.coordinates] : area.coordinates;
  return polygons.some(
    ([outline, ...holes]) =>
      outline !== undefined && inRing(point, outline) && !holes.some((hole) => inRing(point, hole)),
  );
}
