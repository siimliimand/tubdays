/**
 * Address search through In-ADS, the address service of the Estonian Land and Spatial Development
 * Board. Only the typed text and fixed parameters are sent: no cookies, headers or user data.
 */
import { z } from "zod";
import { COUNTY_CODES } from "./types";
import type { AddressSuggestion, CountyCode, GeocodeResult, Geocoder, SearchOptions } from "./types";

export const INADS_URL = "https://inaadress.maaamet.ee/inaadress/gazetteer";

/** Terms of use 2.4.1: search from the fourth character, or when the user starts it. */
export const MIN_QUERY_LENGTH = 4;
export const MIN_MANUAL_QUERY_LENGTH = 3;
const MAX_QUERY_LENGTH = 200;
const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 20;
const DEFAULT_TIMEOUT_MS = 3000;

/** `addresses` is left out entirely when nothing matches; `host` is always there. */
const responseSchema = z
  .object({ host: z.string().optional(), addresses: z.array(z.unknown()).optional() })
  .refine((body) => body.host !== undefined || body.addresses !== undefined);

const coordinate = z.coerce.number().refine((value) => Number.isFinite(value) && value !== 0);

const addressSchema = z.object({
  pikkaadress: z.string().min(1),
  ipikkaadress: z.string().optional(),
  viitepunkt_b: coordinate, // WGS84 latitude
  viitepunkt_l: coordinate, // WGS84 longitude
  ehakmk: z.string().optional(),
  omavalitsus: z.string().optional(),
  asustusyksus: z.string().optional(),
});

function toSuggestion(raw: unknown): AddressSuggestion | undefined {
  const parsed = addressSchema.safeParse(raw);
  if (!parsed.success) return undefined;
  const address = parsed.data;
  const code = `EE-${address.ehakmk}`;
  return {
    label: address.ipikkaadress || address.pikkaadress,
    lat: address.viitepunkt_b,
    lng: address.viitepunkt_l,
    // Tallinn has no `asustusyksus` at city level.
    settlement: address.asustusyksus || address.omavalitsus || "",
    countyCode: (COUNTY_CODES as readonly string[]).includes(code) ? (code as CountyCode) : undefined,
  };
}

/** Trims, collapses spaces and caps the length. */
export function cleanQuery(query: string): string {
  return query.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);
}

export function resultLimit(limit = DEFAULT_LIMIT): number {
  return Math.min(MAX_LIMIT, Math.max(1, Math.trunc(limit) || DEFAULT_LIMIT));
}

export function isTooShort(query: string, { manual }: SearchOptions = {}): boolean {
  return query.length < (manual ? MIN_MANUAL_QUERY_LENGTH : MIN_QUERY_LENGTH);
}

export interface InAdsOptions {
  timeoutMs?: number;
  /** For tests. */
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
}

export class InAdsGeocoder implements Geocoder {
  private readonly timeoutMs: number;
  private readonly fetch: NonNullable<InAdsOptions["fetch"]>;

  constructor(options: InAdsOptions = {}) {
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    // Wrapped: Workers reject `fetch` called with another `this`.
    this.fetch = options.fetch ?? ((url, init) => fetch(url, init));
  }

  async search(query: string, options: SearchOptions = {}): Promise<GeocodeResult> {
    const address = cleanQuery(query);
    if (isTooShort(address, options)) return { ok: true, suggestions: [] };
    const limit = resultLimit(options.limit);
    const url = `${INADS_URL}?${new URLSearchParams({ address, results: String(limit) })}`;
    const signal = AbortSignal.timeout(this.timeoutMs);

    let body: unknown;
    try {
      const response = await this.fetch(url, { signal });
      if (!response.ok) return { ok: false, reason: "HTTP" };
      body = await response.json();
    } catch (error) {
      if (signal.aborted) return { ok: false, reason: "TIMEOUT" };
      return { ok: false, reason: error instanceof SyntaxError ? "BAD_RESPONSE" : "NETWORK" };
    }

    const parsed = responseSchema.safeParse(body);
    if (!parsed.success) return { ok: false, reason: "BAD_RESPONSE" };
    const rows = parsed.data.addresses ?? [];
    const suggestions = rows.map(toSuggestion).filter((s) => s !== undefined);
    // Bad rows are skipped, but if none can be read the format has changed.
    if (rows.length > 0 && suggestions.length === 0) return { ok: false, reason: "BAD_RESPONSE" };
    return { ok: true, suggestions: suggestions.slice(0, limit) };
  }
}

/** Searches In-ADS, or another `geocoder` such as a cached one. */
export function searchAddress(
  query: string,
  { geocoder = new InAdsGeocoder(), ...options }: SearchOptions & { geocoder?: Geocoder } = {},
): Promise<GeocodeResult> {
  return geocoder.search(query, options);
}
