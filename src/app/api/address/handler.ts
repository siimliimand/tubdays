/**
 * `GET /api/address?q=&manual=`: address suggestions from In-ADS. Only the typed text leaves the
 * server: no visitor headers or IP address are forwarded.
 */
import { withCache, type Cache, type Geocoder } from "@/lib/geo";

export interface AddressDeps {
  geocoder: Geocoder;
  cache: Cache;
  limiter: RateLimit;
}

function json(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export async function handleAddressRequest(request: Request, { geocoder, cache, limiter }: AddressDeps) {
  // The IP address is only the limiter's key; it is not stored or logged.
  const { success } = await limiter.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
  if (!success) return json({ ok: false, reason: "RATE_LIMITED" }, 429, { "Retry-After": "60" });

  const params = new URL(request.url).searchParams;
  const result = await withCache(geocoder, cache).search(params.get("q") ?? "", {
    manual: params.get("manual") === "1",
  });
  return result.ok ? json(result) : json({ ok: false }, 503);
}
