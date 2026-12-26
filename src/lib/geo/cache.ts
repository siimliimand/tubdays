import { cleanQuery, isTooShort, resultLimit } from "./inads";
import type { AddressSuggestion, Cache, Geocoder } from "./types";

export const DEFAULT_CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Caches successful results under the normalised query (case and spacing ignored).
 * A failing cache never fails the search.
 */
export function withCache(geocoder: Geocoder, cache: Cache, ttlSeconds = DEFAULT_CACHE_TTL_SECONDS): Geocoder {
  return {
    async search(query, options = {}) {
      const cleaned = cleanQuery(query);
      if (isTooShort(cleaned, options)) return { ok: true, suggestions: [] };
      const key = `geo:v1:${resultLimit(options.limit)}:${cleaned.toLocaleLowerCase("et")}`;

      try {
        const hit = await cache.get(key);
        if (hit !== null) return { ok: true, suggestions: JSON.parse(hit) as AddressSuggestion[] };
      } catch {
        // Treat an unreadable cache as a miss.
      }

      const result = await geocoder.search(cleaned, options);
      if (result.ok) {
        try {
          await cache.put(key, JSON.stringify(result.suggestions), ttlSeconds);
        } catch {
          // The result is still good.
        }
      }
      return result;
    },
  };
}
