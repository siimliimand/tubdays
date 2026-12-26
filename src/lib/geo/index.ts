/** Public API of the geo module. Import from here, not from the individual files. */
export { PLACES, PLACES_SOURCE, SLUG_REDIRECTS } from "@/data/places-ee";
export { DEFAULT_CACHE_TTL_SECONDS, withCache } from "./cache";
export { coverage } from "./coverage";
export { bboxAround, distanceKm, EARTH_RADIUS_KM } from "./distance";
export {
  INADS_URL,
  InAdsGeocoder,
  MIN_MANUAL_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  searchAddress,
  type InAdsOptions,
} from "./inads";
export { countyOf, nearestPlace } from "./places";
export { pointInGeoJSON } from "./polygon";
export { slugify } from "./slug";
export * from "./types";
