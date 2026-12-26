import { waitUntil } from "cloudflare:workers";
import { getBinding } from "@/lib/env";
import { parseRange, resolveRange, type RangeSpec } from "@/lib/tiles/range";

/** Versioned names only, so nothing else under the `tiles/` prefix (or outside it) is reachable. */
const TILE_FILE = /^[a-z0-9-]+\.pmtiles$/;

const CACHE_NAME = "tiles";

/** Larger ranges are served from R2 every time; map clients ask for far less. */
const MAX_CACHED_BYTES = 8 * 1024 * 1024;

/**
 * Serves PMTiles archives from R2 with HTTP range support. File names change with every tile build,
 * so responses are immutable. Workers responses are not cached by Cloudflare on their own, and the
 * Cache API rejects 206, so ranges are stored there as 200 under a range-specific key.
 */
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!TILE_FILE.test(file)) return notFound();

  const spec = parseRange(request.headers.get("range"));
  const url = new URL(request.url);
  const cacheKey = spec && `${url.origin}/tiles/${file}?range=${encodeURIComponent(request.headers.get("range")!.trim())}`;

  if (cacheKey) {
    const hit = await (await caches.open(CACHE_NAME)).match(cacheKey);
    if (hit) {
      const headers = new Headers(hit.headers);
      if (isNotModified(request, headers.get("etag"))) return notModified(headers);
      return new Response(hit.body, { status: 206, headers });
    }
  }

  const bucket = getBinding("FILES");
  const key = `tiles/${file}`;

  // Revalidation needs only the metadata, not a body.
  if (request.headers.has("if-none-match")) {
    const head = await bucket.head(key);
    if (head && isNotModified(request, head.httpEtag)) return notModified(baseHeaders(head));
  }

  let object: R2ObjectBody | null;
  try {
    object = await bucket.get(key, spec ? { range: spec } : undefined);
  } catch (error) {
    // R2 throws for a range outside the object.
    const head = spec && (await bucket.head(key));
    if (!head || resolveRange(spec, head.size)) throw error;
    return unsatisfiable(head.size);
  }
  if (!object) return notFound();

  const headers = baseHeaders(object);
  return spec ? partial(object, spec, headers, cacheKey!) : full(object, headers);
}

function baseHeaders(object: R2Object) {
  return new Headers({
    "Content-Type": "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
    ETag: object.httpEtag,
  });
}

function full(object: R2ObjectBody, headers: Headers) {
  headers.set("Content-Length", String(object.size));
  return new Response(object.body, { status: 200, headers });
}

async function partial(object: R2ObjectBody, spec: RangeSpec, headers: Headers, cacheKey: string) {
  const range = resolveRange(spec, object.size);
  if (!range) {
    await object.body.cancel();
    return unsatisfiable(object.size);
  }
  const length = range.end - range.start + 1;
  headers.set("Content-Range", `bytes ${range.start}-${range.end}/${object.size}`);
  headers.set("Content-Length", String(length));

  if (length > MAX_CACHED_BYTES) return new Response(object.body, { status: 206, headers });

  const bytes = await object.arrayBuffer();
  const copy = new Response(bytes, { status: 200, headers });
  waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy)));
  return new Response(bytes, { status: 206, headers });
}

function isNotModified(request: Request, etag: string | null) {
  const header = request.headers.get("if-none-match");
  if (!header || !etag) return false;
  return header.split(",").some((value) => value.trim().replace(/^W\//, "") === etag);
}

function notModified(headers: Headers) {
  headers.delete("Content-Length");
  headers.delete("Content-Range");
  return new Response(null, { status: 304, headers });
}

function unsatisfiable(size: number) {
  return new Response(null, {
    status: 416,
    headers: { "Content-Range": `bytes */${size}`, "Cache-Control": "no-store" },
  });
}

function notFound() {
  // Not cached: the file may be uploaded a moment later.
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}
