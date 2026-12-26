import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";
import { handleAddressRequest } from "@/app/api/address/handler";
import { GET } from "@/app/api/address/route";
import { InAdsGeocoder, type Cache, type GeocodeResult, type Geocoder } from "@/lib/geo";

const SUGGESTION = { label: "Rüütli tn 1, Tartu linn", lat: 58.38, lng: 26.72, settlement: "Tartu linn" };

const cache: Cache = {
  get: (key) => env.CACHE.get(key),
  put: (key, value, ttl) => env.CACHE.put(key, value, { expirationTtl: ttl }),
};

function fakeGeocoder(result: GeocodeResult = { ok: true, suggestions: [SUGGESTION] }) {
  const search = vi.fn<Geocoder["search"]>(async () => result);
  return { geocoder: { search } satisfies Geocoder, search };
}

/** Each test uses its own client address, so the rate limits don't add up across tests. */
function call(geocoder: Geocoder, query: string, ip: string) {
  const request = new Request(`https://portal.test/api/address?${query}`, { headers: { "cf-connecting-ip": ip } });
  return handleAddressRequest(request, { geocoder, cache, limiter: env.ADDRESS_RATE_LIMIT });
}

describe("GET /api/address", () => {
  it("returns suggestions and asks the service once for the same query", async () => {
    const { geocoder, search } = fakeGeocoder();
    const first = await call(geocoder, "q=R%C3%BC%C3%BCtli%201", "10.0.0.1");
    const second = await call(geocoder, "q=r%C3%BC%C3%BCtli%20%201", "10.0.0.1");
    for (const res of [first, second]) {
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ ok: true, suggestions: [SUGGESTION] });
    }
    expect(search).toHaveBeenCalledOnce();
  });

  it("does not call the service for three characters, unless the search is manual", async () => {
    const { geocoder, search } = fakeGeocoder();
    const short = await call(geocoder, "q=Elv", "10.0.0.2");
    expect(await short.json()).toEqual({ ok: true, suggestions: [] });
    expect(search).not.toHaveBeenCalled();

    await call(geocoder, "q=Elv&manual=1", "10.0.0.2");
    expect(search).toHaveBeenCalledExactlyOnceWith("Elv", { manual: true });
  });

  it("answers { ok: false } with 503 when the service is down, and does not cache that", async () => {
    const { geocoder, search } = fakeGeocoder({ ok: false, reason: "TIMEOUT" });
    for (let i = 0; i < 2; i++) {
      const res = await call(geocoder, "q=Narva%20mnt", "10.0.0.3");
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ ok: false });
    }
    expect(search).toHaveBeenCalledTimes(2);
  });

  it("sends the service none of the visitor's headers or IP address", async () => {
    const fetch = vi.fn(async () => Response.json({ host: "x" }));
    const request = new Request("https://portal.test/api/address?q=Vabaduse", {
      headers: { "cf-connecting-ip": "10.0.0.4", cookie: "a=b", "user-agent": "Visitor" },
    });
    await handleAddressRequest(request, {
      geocoder: new InAdsGeocoder({ fetch }),
      cache,
      limiter: env.ADDRESS_RATE_LIMIT,
    });
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain("10.0.0.4");
    expect(Object.keys(init)).toEqual(["signal"]);
  });

  it("answers 429 from the 31st request in a minute without calling the service", async () => {
    const { geocoder, search } = fakeGeocoder();
    for (let i = 0; i < 30; i++) expect((await call(geocoder, `q=Tartu%20${i}`, "10.0.0.5")).status).toBe(200);
    expect(search).toHaveBeenCalledTimes(30);

    const res = await call(geocoder, "q=Tartu%20flood", "10.0.0.5");
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    expect(await res.json()).toEqual({ ok: false, reason: "RATE_LIMITED" });
    expect(search).toHaveBeenCalledTimes(30);

    // Another client is not affected.
    expect((await call(geocoder, "q=Tartu%20flood", "10.0.0.6")).status).toBe(200);
  });

  it("is wired to the Worker's bindings", async () => {
    // Too short to reach In-ADS.
    const res = await GET(new Request("https://portal.test/api/address?q=ab"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, suggestions: [] });
  });
});
