import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from ".";

// The unit project's `env` is an empty object, so each test sets what it needs.
const vars = env as unknown as Record<string, string | undefined>;
const fetchMock = vi.fn<typeof fetch>();
const sent = () => Object.fromEntries(fetchMock.mock.calls[0][1]!.body as FormData);

beforeEach(() => {
  vars.ENVIRONMENT = "production";
  vars.TURNSTILE_SECRET_KEY = "secret";
  fetchMock.mockReset().mockImplementation(async () => Response.json({ success: true }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  delete vars.ENVIRONMENT;
  delete vars.TURNSTILE_SECRET_KEY;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("verifyTurnstile", () => {
  it("sends the secret, the token and the address to Cloudflare", async () => {
    expect(await verifyTurnstile("token", "10.0.0.1")).toBe(true);
    expect(fetchMock.mock.calls[0][0]).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(sent()).toEqual({ secret: "secret", response: "token", remoteip: "10.0.0.1" });
  });

  it.each([null, "", "x".repeat(2049)])("refuses a missing or oversized token without asking", async (token) => {
    expect(await verifyTurnstile(token, null)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses what Cloudflare refuses", async () => {
    fetchMock.mockImplementation(async () => Response.json({ success: false }));
    expect(await verifyTurnstile("token", null)).toBe(false);
  });

  it("refuses when Cloudflare cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect(await verifyTurnstile("token", null)).toBe(false);
  });

  it.each(["production", "staging"])("refuses everything in %s without a secret", async (environment) => {
    vars.ENVIRONMENT = environment;
    delete vars.TURNSTILE_SECRET_KEY;
    expect(await verifyTurnstile("token", null)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["development", "test"])("uses the always-pass test secret in %s", async (environment) => {
    vars.ENVIRONMENT = environment;
    delete vars.TURNSTILE_SECRET_KEY;
    expect(await verifyTurnstile("token", null)).toBe(true);
    expect(sent().secret).toBe("1x0000000000000000000000000000000AA");
  });
});
