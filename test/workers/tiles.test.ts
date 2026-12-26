import { env } from "cloudflare:workers";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/tiles/[file]/route";

const FILE = "estonia-20260101.pmtiles";
const BYTES = Uint8Array.from({ length: 40_000 }, (_, i) => i % 251);

const request = (file: string, headers?: Record<string, string>) =>
  GET(new Request(`https://portal.test/tiles/${file}`, { headers }), { params: Promise.resolve({ file }) });
const body = async (res: Response) => new Uint8Array(await res.arrayBuffer());

beforeAll(async () => {
  await env.FILES.put(`tiles/${FILE}`, BYTES);
  await env.FILES.put("secret.pmtiles", "not a tile");
});
afterEach(() => vi.restoreAllMocks());

describe("GET /tiles/[file]", () => {
  it("serves the whole file with cache headers and an ETag", async () => {
    const res = await request(FILE);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-length")).toBe("40000");
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(res.headers.get("etag")).toMatch(/^".+"$/);
    expect(await body(res)).toEqual(BYTES);
  });

  it("returns 206 with exactly the requested bytes", async () => {
    const res = await request(FILE, { range: "bytes=0-16383" });
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 0-16383/40000");
    expect(res.headers.get("content-length")).toBe("16384");
    expect(await body(res)).toEqual(BYTES.slice(0, 16384));
  });

  it.each([
    ["bytes=39990-", "bytes 39990-39999/40000", 39990],
    ["bytes=39000-99999", "bytes 39000-39999/40000", 39000],
    ["bytes=-100", "bytes 39900-39999/40000", 39900],
  ])("handles %s", async (range, contentRange, start) => {
    const res = await request(FILE, { range });
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe(contentRange);
    expect(await body(res)).toEqual(BYTES.slice(start));
  });

  it("answers a repeated range from the edge cache without reading R2", async () => {
    await (await request(FILE, { range: "bytes=100-199" })).arrayBuffer();
    await vi.waitFor(async () => {
      const cache = await caches.open("tiles");
      expect(await cache.match(`https://portal.test/tiles/${FILE}?range=bytes%3D100-199`)).toBeDefined();
    });
    const get = vi.spyOn(env.FILES, "get");

    const res = await request(FILE, { range: "bytes=100-199" });
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 100-199/40000");
    expect(await body(res)).toEqual(BYTES.slice(100, 200));
    expect(get).not.toHaveBeenCalled();
  });

  it("returns 304 when the ETag matches", async () => {
    const etag = (await env.FILES.head(`tiles/${FILE}`))!.httpEtag;
    const res = await request(FILE, { "if-none-match": etag });
    expect(res.status).toBe(304);
    expect(await res.text()).toBe("");
  });

  it("returns 416 for a range beyond the file", async () => {
    const res = await request(FILE, { range: "bytes=40000-40010" });
    expect(res.status).toBe(416);
    expect(res.headers.get("content-range")).toBe("bytes */40000");
  });

  it.each(["estonia-19990101.pmtiles", "", "manifest.json", "../secret.pmtiles", "a/b.pmtiles"])(
    "returns 404 for %j",
    async (file) => {
      for (const headers of [undefined, { range: "bytes=0-10" }]) {
        const res = await request(file, headers);
        expect(res.status).toBe(404);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.text()).toBe("Not found");
      }
    },
  );
});
