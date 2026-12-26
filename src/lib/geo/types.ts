/** Types of the geo module. All coordinates are WGS84 degrees. */

export interface Point {
  lat: number;
  lng: number;
}

export interface BBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/** ISO 3166-2:EE county codes. The digits equal the EHAK county code (`ehakmk`) used by In-ADS. */
export const COUNTY_CODES = [
  "EE-37", "EE-39", "EE-45", "EE-50", "EE-52", "EE-56", "EE-60", "EE-64",
  "EE-68", "EE-71", "EE-74", "EE-79", "EE-81", "EE-84", "EE-87",
] as const;

export type CountyCode = (typeof COUNTY_CODES)[number];

/** GeoJSON position: `[lng, lat]`, note the order. */
export type Position = readonly number[];
export type Ring = readonly Position[];

/** The first ring of a polygon is its outline, the others are holes. */
export type GeoJSONArea =
  | { type: "Polygon"; coordinates: readonly Ring[] }
  | { type: "MultiPolygon"; coordinates: readonly (readonly Ring[])[] };

export type ServiceArea =
  | { type: "radius"; radiusKm: number }
  | { type: "county"; countyCodes: readonly CountyCode[] }
  | { type: "polygon"; polygon: GeoJSONArea };

export interface ServiceCompany {
  /** Where the company delivers from; distances are measured from here. */
  base: Point;
  serviceAreas: readonly ServiceArea[];
}

/** A customer's location. Pass `countyCode` when the address search gave one. */
export type CustomerPoint = Point & { countyCode?: CountyCode };

export interface Coverage {
  covered: boolean;
  distanceKm: number;
}

export type PlaceType = "county" | "town" | "area";

export interface Place extends Point {
  slug: string;
  /** Estonian name. */
  name: string;
  type: PlaceType;
  countyCode: CountyCode;
  geojson?: GeoJSONArea;
}

export interface AddressSuggestion extends Point {
  label: string;
  /** Town, village or city district; empty when the result is a whole municipality or county. */
  settlement: string;
  countyCode?: CountyCode;
}

export type GeocodeFailure = "TIMEOUT" | "NETWORK" | "HTTP" | "BAD_RESPONSE";

export type GeocodeResult =
  | { ok: true; suggestions: AddressSuggestion[] }
  | { ok: false; reason: GeocodeFailure };

export interface SearchOptions {
  /** Maximum number of suggestions, 1–20. Default 5. */
  limit?: number;
  /** The user started the search themselves (Enter or a button), which allows 3-character queries. */
  manual?: boolean;
}

/** One address provider per country. Implementations must not throw. */
export interface Geocoder {
  search(query: string, options?: SearchOptions): Promise<GeocodeResult>;
}

/** Minimal string cache, easy to back with Workers KV. */
export interface Cache {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, ttlSeconds: number): Promise<void>;
}
