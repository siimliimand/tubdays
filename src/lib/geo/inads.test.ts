import { describe, expect, it, vi } from "vitest";
import empty from "./__fixtures__/inads-empty.json";
import kures from "./__fixtures__/inads-kures.json";
import ruutli from "./__fixtures__/inads-ruutli.json";
import { withCache } from "./cache";
import { InAdsGeocoder, searchAddress, type InAdsOptions } from "./inads";
import type { Cache } from "./types";

const answer = (body: unknown, status = 200) =>
  vi.fn<NonNullable<InAdsOptions["fetch"]>>(async () => new Response(JSON.stringify(body), { status }));

describe("InAdsGeocoder", () => {
  it("returns WGS84 suggestions from a recorded response", async () => {
    const result = await searchAddress("Rüütli 1, Tartu", { geocoder: new InAdsGeocoder({ fetch: answer(ruutli) }) });
    expect(result).toEqual({
      ok: true,
      suggestions: [
        {
          label: "Rüütli tn 1, Tartu linn, Tartu linn, Tartu maakond",
          lat: 58.380432,
          lng: 26.722419,
          settlement: "Tartu linn",
          countyCode: "EE-79",
        },
      ],
    });
  });

  it("reads settlement results and respects the limit", async () => {
    const result = await new InAdsGeocoder({ fetch: answer(kures) }).search("kures", { limit: 2 });
    if (!result.ok) throw new Error(result.reason);
    expect(result.suggestions).toHaveLength(2);
    expect(result.suggestions[0]).toMatchObject({ settlement: "Kuressaare linn", countyCode: "EE-74" });
  });

  it("returns an empty list when nothing matches", async () => {
    const result = await new InAdsGeocoder({ fetch: answer(empty) }).search("qqqqzzzz");
    expect(result).toEqual({ ok: true, suggestions: [] });
  });

  it("sends only the query and the result count", async () => {
    const fetch = answer(ruutli);
    await new InAdsGeocoder({ fetch }).search("  Rüütli   1 ", { limit: 3 });
    const [url, init] = fetch.mock.calls[0];
    expect([...new URL(url).searchParams]).toEqual([
      ["address", "Rüütli 1"],
      ["results", "3"],
    ]);
    expect(Object.keys(init)).toEqual(["signal"]);
  });

  it("does not call In-ADS for short queries", async () => {
    const fetch = answer(ruutli);
    const geocoder = new InAdsGeocoder({ fetch });
    for (const query of ["", " ta ", "tar"]) {
      expect(await geocoder.search(query)).toEqual({ ok: true, suggestions: [] });
    }
    await geocoder.search("ta", { manual: true });
    expect(fetch).not.toHaveBeenCalled();
    await geocoder.search("tar", { manual: true });
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("reports a timeout", async () => {
    const hang = (_url: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
      });
    const result = await new InAdsGeocoder({ fetch: hang, timeoutMs: 10 }).search("Tartu");
    expect(result).toEqual({ ok: false, reason: "TIMEOUT" });
  });

  it.each([
    ["NETWORK", vi.fn(async () => Promise.reject(new TypeError("offline")))],
    ["HTTP", answer({}, 503)],
    ["BAD_RESPONSE", vi.fn(async () => new Response("<html>"))],
    ["BAD_RESPONSE", answer({ error: "no" })],
    ["BAD_RESPONSE", answer({ addresses: [{ name: "new format" }] })],
  ])("reports %s without throwing", async (reason, fetch) => {
    expect(await new InAdsGeocoder({ fetch }).search("Tartu")).toEqual({ ok: false, reason });
  });
});

function memoryCache() {
  const store = new Map<string, { value: string; expires: number }>();
  return {
    async get(key: string) {
      const entry = store.get(key);
      return entry && entry.expires > Date.now() ? entry.value : null;
    },
    async put(key: string, value: string, ttlSeconds: number) {
      store.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
    },
  } satisfies Cache;
}

describe("withCache", () => {
  it("answers the same normalised query from the cache until the TTL ends", async () => {
    vi.useFakeTimers();
    try {
      const fetch = answer(ruutli);
      const geocoder = withCache(new InAdsGeocoder({ fetch }), memoryCache(), 60);
      const first = await geocoder.search("Rüütli 1");
      expect(await geocoder.search("  RÜÜTLI   1 ")).toEqual(first);
      expect(fetch).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(61_000);
      await geocoder.search("Rüütli 1");
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not cache failures", async () => {
    const fetch = answer({}, 500);
    const geocoder = withCache(new InAdsGeocoder({ fetch }), memoryCache());
    await geocoder.search("Tartu");
    await geocoder.search("Tartu");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("works when the cache is broken", async () => {
    const broken: Cache = {
      get: () => Promise.reject(new Error("down")),
      put: () => Promise.reject(new Error("down")),
    };
    const result = await withCache(new InAdsGeocoder({ fetch: answer(ruutli) }), broken).search("Tartu");
    expect(result.ok).toBe(true);
  });
});
