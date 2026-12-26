/**
 * Fetches a feed from a user-supplied URL. Only HTTPS to public host names is allowed, and every
 * redirect is checked again. Nothing is logged: the URL is the calendar's secret.
 */
import type { FetchResult } from "./types";

const TIMEOUT_MS = 10_000;
export const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;

const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const INTERNAL_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home.arpa"];

/** The URL to fetch (`webcal:` becomes `https:`), or null when it is not allowed. */
export function normalizeFeedUrl(input: string, base?: URL): URL | null {
  let url: URL;
  try {
    url = new URL(input.trim().replace(/^webcal:/i, "https:"), base);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;

  // `URL` has already turned every IPv4 spelling into dotted decimal.
  const host = url.hostname.replace(/\.+$/, "");
  const isAddress = host.startsWith("[") || /^\d+\.\d+\.\d+\.\d+$/.test(host);
  // A name without a dot (localhost included) only resolves inside a network.
  const isInternal = !host.includes(".") || INTERNAL_SUFFIXES.some((end) => host.endsWith(end));
  return isAddress || isInternal ? null : url;
}

export interface FetchFeedOptions {
  etag?: string;
  lastModified?: string;
  /** For tests. */
  timeoutMs?: number;
  /** For tests. */
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
}

/** The body as text, or null once it passes the size limit. */
async function readLimited(response: Response): Promise<string | null> {
  if (Number(response.headers.get("content-length")) > MAX_BYTES) {
    await response.body?.cancel();
    return null;
  }
  if (!response.body) return "";

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function fetchFeed(
  input: string,
  {
    etag,
    lastModified,
    timeoutMs = TIMEOUT_MS,
    // Wrapped: Workers reject `fetch` called with another `this`.
    fetch: send = (url, init) => fetch(url, init),
  }: FetchFeedOptions = {},
): Promise<FetchResult> {
  let url = normalizeFeedUrl(input);
  if (!url) return { ok: false, code: "INVALID_URL" };

  const headers: Record<string, string> = {};
  if (etag) headers["If-None-Match"] = etag;
  if (lastModified) headers["If-Modified-Since"] = lastModified;
  // One time limit for all redirects and the body.
  const signal = AbortSignal.timeout(timeoutMs);

  try {
    for (let redirects = 0; ; redirects++) {
      const response = await send(url.href, { headers, signal, redirect: "manual" });
      const { status } = response;

      if (status === 200) {
        const text = await readLimited(response);
        if (text === null) return { ok: false, code: "TOO_LARGE" };
        return {
          ok: true,
          notModified: false,
          text,
          etag: response.headers.get("etag") ?? undefined,
          lastModified: response.headers.get("last-modified") ?? undefined,
        };
      }

      await response.body?.cancel();
      if (status === 304) return { ok: true, notModified: true };

      const location = response.headers.get("location");
      if (!REDIRECTS.has(status) || !location || redirects >= MAX_REDIRECTS) {
        return { ok: false, code: `HTTP_${status}` };
      }
      url = normalizeFeedUrl(location, url);
      if (!url) return { ok: false, code: "INVALID_URL" };
    }
  } catch {
    return { ok: false, code: signal.aborted ? "TIMEOUT" : "NETWORK" };
  }
}
