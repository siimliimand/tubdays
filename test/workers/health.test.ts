import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";

afterEach(() => vi.restoreAllMocks());

describe("GET /api/health", () => {
  it("returns 200 when all bindings are healthy", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: "ok",
      checks: { d1: "ok", r2: "ok", kv: "ok", email: "ok" },
    });
  });

  it("returns 503 and marks d1 as failing when the D1 query throws", async () => {
    vi.spyOn(env.DB, "prepare").mockImplementation(() => {
      throw new Error("D1 down: secret details");
    });
    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json<{ checks: Record<string, string> }>();
    expect(body.checks).toEqual({ d1: "fail", r2: "ok", kv: "ok", email: "ok" });
    expect(JSON.stringify(body)).not.toContain("secret");
  });
});
