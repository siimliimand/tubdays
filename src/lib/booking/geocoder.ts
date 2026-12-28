/** The address search the booking form's actions use: In-ADS behind the same cache as `/api/address`. */
import { getBinding } from "@/lib/env";
import { withCache } from "@/lib/geo/cache";
import { InAdsGeocoder } from "@/lib/geo/inads";
import type { Geocoder } from "@/lib/geo/types";

export function bookingGeocoder(): Geocoder {
  const kv = getBinding("CACHE");
  return withCache(new InAdsGeocoder(), {
    get: (key) => kv.get(key),
    put: (key, value, ttl) => kv.put(key, value, { expirationTtl: ttl }),
  });
}
