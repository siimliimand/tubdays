import { getBinding } from "@/lib/env";
import { InAdsGeocoder, type Cache } from "@/lib/geo";
import { handleAddressRequest } from "./handler";

function kvCache(kv: KVNamespace): Cache {
  return {
    get: (key) => kv.get(key),
    put: (key, value, ttl) => kv.put(key, value, { expirationTtl: ttl }),
  };
}

export async function GET(request: Request) {
  return handleAddressRequest(request, {
    geocoder: new InAdsGeocoder(),
    cache: kvCache(getBinding("CACHE")),
    limiter: getBinding("ADDRESS_RATE_LIMIT"),
  });
}
