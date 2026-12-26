import { describe, expect, it, vi } from "vitest";
import { fetchFeed, MAX_BYTES, normalizeFeedUrl } from "./fetch";

const URL_ = "https://calendar.example.com/private/basic.ics";

type Send = (url: string, init: RequestInit) => Promise<Response>;

/** Answers with the given responses in turn. */
function server(...responses: Response[]) {
  return vi.fn<Send>(async () => responses.shift()!);
}

const redirect = (location: string, status = 302) =>
  new Response(null, { status, headers: { location } });

describe("URL validation", () => {
  it("rewrites webcal to https", async () => {
    const fetch = server(new Response("x"));
    await fetchFeed("webcal://calendar.google.com/calendar/ical/x/basic.ics", { fetch });
    expect(fetch.mock.calls[0][0]).toBe("https://calendar.google.com/calendar/ical/x/basic.ics");
  });

  it.each([
    "http://calendar.example.com/a.ics",
    "ftp://calendar.example.com/a.ics",
    "file:///etc/passwd",
    "not a url",
    "https://127.0.0.1/feed.ics",
    "https://2130706433/feed.ics",
    "https://0x7f.1/feed.ics",
    "https://8.8.8.8/feed.ics",
    "https://[::1]/feed.ics",
    "https://localhost/feed.ics",
    "https://LOCALHOST./feed.ics",
    "https://app.localhost/feed.ics",
    "https://printer.local/feed.ics",
    "https://metadata.google.internal/feed.ics",
    "https://router/feed.ics",
    "https://user:password@calendar.example.com/a.ics",
  ])("refuses %s without a request", async (url) => {
    const fetch = server();
    expect(await fetchFeed(url, { fetch })).toEqual({ ok: false, code: "INVALID_URL" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps the path and query of an allowed URL", () => {
    expect(normalizeFeedUrl(` ${URL_}?key=1 `)?.href).toBe(`${URL_}?key=1`);
  });
});

describe("responses", () => {
  it("returns the text and validators", async () => {
    const headers = { etag: '"v1"', "last-modified": "Sat, 12 Jun 2027 09:00:00 GMT" };
    const fetch = server(new Response("BEGIN:VCALENDAR ü", { headers }));
    expect(await fetchFeed(URL_, { fetch })).toEqual({
      ok: true,
      notModified: false,
      text: "BEGIN:VCALENDAR ü",
      etag: '"v1"',
      lastModified: "Sat, 12 Jun 2027 09:00:00 GMT",
    });
    expect(fetch.mock.calls[0][1].headers).toEqual({});
  });

  it("sends the validators and reports 304", async () => {
    const fetch = server(new Response(null, { status: 304 }));
    const result = await fetchFeed(URL_, { fetch, etag: '"v1"', lastModified: "yesterday" });
    expect(result).toEqual({ ok: true, notModified: true });
    expect(fetch.mock.calls[0][1].headers).toEqual({
      "If-None-Match": '"v1"',
      "If-Modified-Since": "yesterday",
    });
  });

  it.each([204, 401, 404, 500])("reports HTTP_%i", async (status) => {
    const fetch = server(new Response(null, { status }));
    expect(await fetchFeed(URL_, { fetch })).toEqual({ ok: false, code: `HTTP_${status}` });
  });

  it("reports a failed request", async () => {
    const fetch = vi.fn<Send>(async () => {
      throw new TypeError("connection refused");
    });
    expect(await fetchFeed(URL_, { fetch })).toEqual({ ok: false, code: "NETWORK" });
  });

  it("times out", async () => {
    const fetch = vi.fn<Send>(
      (_, { signal }) =>
        new Promise((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason))),
    );
    expect(await fetchFeed(URL_, { fetch, timeoutMs: 10 })).toEqual({ ok: false, code: "TIMEOUT" });
  });
});

describe("redirects", () => {
  it("follows them without letting fetch do it", async () => {
    const fetch = server(redirect("/moved.ics"), new Response("x"));
    expect(await fetchFeed(URL_, { fetch })).toMatchObject({ ok: true, text: "x" });
    expect(fetch.mock.calls[1][0]).toBe("https://calendar.example.com/moved.ics");
    expect(fetch.mock.calls.every(([, init]) => init.redirect === "manual")).toBe(true);
  });

  it.each(["http://calendar.example.com/a.ics", "https://127.0.0.1/a.ics", "https://localhost/"])(
    "refuses a redirect to %s",
    async (location) => {
      const fetch = server(redirect(location));
      expect(await fetchFeed(URL_, { fetch })).toEqual({ ok: false, code: "INVALID_URL" });
      expect(fetch).toHaveBeenCalledTimes(1);
    },
  );

  it("gives up after five", async () => {
    const fetch = server(...Array.from({ length: 7 }, () => redirect("/again")));
    expect(await fetchFeed(URL_, { fetch })).toEqual({ ok: false, code: "HTTP_302" });
    expect(fetch).toHaveBeenCalledTimes(6);
  });
});

describe("size limit", () => {
  it("refuses a large declared length", async () => {
    const headers = { "content-length": String(MAX_BYTES + 1) };
    const fetch = server(new Response("x", { headers }));
    expect(await fetchFeed(URL_, { fetch })).toEqual({ ok: false, code: "TOO_LARGE" });
  });

  it("stops reading a body past the limit", async () => {
    let pulled = 0;
    const cancel = vi.fn();
    const body = new ReadableStream({
      pull(controller) {
        pulled++;
        controller.enqueue(new Uint8Array(1024 * 1024));
      },
      cancel,
    });
    const fetch = server(new Response(body));
    expect(await fetchFeed(URL_, { fetch })).toEqual({ ok: false, code: "TOO_LARGE" });
    expect(cancel).toHaveBeenCalled();
    expect(pulled).toBeLessThan(10);
  });

  it("accepts a body exactly at the limit", async () => {
    const fetch = server(new Response(new Uint8Array(MAX_BYTES)));
    expect(await fetchFeed(URL_, { fetch })).toMatchObject({ ok: true });
  });
});
