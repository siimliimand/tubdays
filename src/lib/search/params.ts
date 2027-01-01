/**
 * The URL is the search state: `/otsi?asukoht=&lat=&lng=&mk=&tyyp=&tarne=1&ise=1&sort=&kuupaev=&kuni=&vaba=1`.
 * It holds a settlement name and rounded coordinates, never a street address.
 */
import { PLACES } from "@/data/places-ee";
import { countyOf } from "@/lib/geo/places";
import { isLocalDate } from "@/lib/pricing/dates";
import type { LocalDate } from "@/lib/pricing/types";
import { COUNTY_CODES, type AddressSuggestion, type CustomerPoint, type Point } from "@/lib/geo/types";
import { PATHS } from "@/lib/seo/url";
import { parseSearchType, type SearchType } from "./constants";

// Imported from the individual files: this module is part of the browser bundle.

/** `best` is the default and is left out of the URL. */
export const SORT_PARAMS = { best: undefined, price: "hind", distance: "kaugus" } as const;
export type SortOrder = keyof typeof SORT_PARAMS;

/** About 100 m: enough for distances, too coarse to point at a home. */
const COORDINATE_DECIMALS = 3;
const MAX_LABEL_LENGTH = 80;

const ESTONIA = { minLat: 57.5, maxLat: 59.85, minLng: 21.7, maxLng: 28.25 };

export interface SearchQuery {
  /** Name shown for the location. Only set together with `point`. */
  label?: string;
  point?: CustomerPoint;
  type?: SearchType;
  /** "Delivers to me". Needs `point`. */
  delivers: boolean;
  selfPickup: boolean;
  /** `distance` needs `point`. */
  sort: SortOrder;
  /** First day availability is asked for. */
  date?: LocalDate;
  /** Last day, when after `date`. */
  until?: LocalDate;
  /** Needs `date`. */
  onlyFree: boolean;
}

export const EMPTY_QUERY: SearchQuery = { delivers: false, selfPickup: false, sort: "best", onlyFree: false };

export function roundCoordinate(value: number): number {
  return Number(value.toFixed(COORDINATE_DECIMALS));
}

export function isInEstonia({ lat, lng }: Point): boolean {
  return lat >= ESTONIA.minLat && lat <= ESTONIA.maxLat && lng >= ESTONIA.minLng && lng <= ESTONIA.maxLng;
}

type RawParams = URLSearchParams | Record<string, string | string[] | undefined>;

/** The first value of a parameter, or an empty string. */
function reader(params: RawParams): (key: string) => string {
  if (params instanceof URLSearchParams) return (key) => params.get(key) ?? "";
  return (key) => [params[key] ?? ""].flat()[0] ?? "";
}

function parsePoint(get: (key: string) => string): CustomerPoint | undefined {
  const [lat, lng] = [get("lat"), get("lng")];
  if (!lat.trim() || !lng.trim()) return undefined;
  const point = { lat: roundCoordinate(Number(lat)), lng: roundCoordinate(Number(lng)) };
  // NaN and infinities fail the comparisons too.
  if (!isInEstonia(point)) return undefined;
  const county = COUNTY_CODES.find((code) => code === get("mk"));
  return { ...point, countyCode: county ?? countyOf(point) };
}

/** A real date, and with `today` not one before it. */
function parseDay(value: string, today?: LocalDate): LocalDate | undefined {
  return isLocalDate(value) && (!today || value >= today) ? value : undefined;
}

/**
 * Missing and unknown values are ignored, so any URL gives a usable search. Give `today` (in Tallinn)
 * to ignore past dates.
 */
export function parseSearchParams(params: RawParams, today?: LocalDate): SearchQuery {
  const get = reader(params);
  const point = parsePoint(get);
  const sort = (Object.keys(SORT_PARAMS) as SortOrder[]).find((key) => SORT_PARAMS[key] === get("sort")) ?? "best";
  const date = parseDay(get("kuupaev"), today);
  const until = date && parseDay(get("kuni"), today);
  return {
    label: (point && get("asukoht").trim().slice(0, MAX_LABEL_LENGTH)) || undefined,
    point,
    type: parseSearchType(get("tyyp")),
    delivers: point !== undefined && get("tarne") === "1",
    selfPickup: get("ise") === "1",
    sort: sort === "distance" && !point ? "best" : sort,
    date,
    until: date && until && until > date ? until : undefined,
    onlyFree: date !== undefined && get("vaba") === "1",
  };
}

export function searchUrl(query: SearchQuery): string {
  const { label, point, type, delivers, selfPickup, sort, date, until, onlyFree } = query;
  const params = new URLSearchParams();
  if (point) {
    if (label) params.set("asukoht", label);
    params.set("lat", String(roundCoordinate(point.lat)));
    params.set("lng", String(roundCoordinate(point.lng)));
    if (point.countyCode) params.set("mk", point.countyCode);
  }
  if (type) params.set("tyyp", type);
  if (delivers && point) params.set("tarne", "1");
  if (selfPickup) params.set("ise", "1");
  const sortParam = SORT_PARAMS[sort];
  if (sortParam && (sort !== "distance" || point)) params.set("sort", sortParam);
  if (date) {
    params.set("kuupaev", date);
    if (until && until > date) params.set("kuni", until);
    if (onlyFree) params.set("vaba", "1");
  }
  const search = params.toString();
  return search ? `${PATHS.search}?${search}` : PATHS.search;
}

/** The company page with what the search was for, so that nobody enters the dates twice. */
export function companyUrl(slug: string, { label, point, type, selfPickup, date, until }: SearchQuery): string {
  const search = searchUrl({ ...EMPTY_QUERY, label, point, type, selfPickup, date, until });
  return `${PATHS.company(slug)}${search.slice(PATHS.search.length)}`;
}

/**
 * What a chosen address puts in the URL: its settlement, never `label`, which holds the street.
 * Results without a settlement are named after their county.
 */
export function locationFromSuggestion(suggestion: AddressSuggestion): { label?: string; point: CustomerPoint } {
  const { lat, lng, settlement, countyCode } = suggestion;
  const county = PLACES.find((place) => place.type === "county" && place.countyCode === countyCode);
  return {
    label: settlement || county?.name,
    point: { lat: roundCoordinate(lat), lng: roundCoordinate(lng), countyCode },
  };
}
