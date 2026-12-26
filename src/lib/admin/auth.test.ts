import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifyAccessJwt } from "@/lib/access";
import { requireAdmin } from "./auth";

const requestHeaders = new Headers();
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/lib/access", () => ({ verifyAccessJwt: vi.fn() }));

const vars = env as unknown as Record<string, string>;
const verify = vi.mocked(verifyAccessJwt);

beforeEach(() => {
  Object.assign(vars, { ENVIRONMENT: "staging", ACCESS_TEAM_DOMAIN: "team.example", ACCESS_AUD: "aud" });
  requestHeaders.delete("cf-access-jwt-assertion");
  verify.mockReset().mockResolvedValue(null);
});

describe("requireAdmin", () => {
  it("returns the identity of a verified token", async () => {
    requestHeaders.set("cf-access-jwt-assertion", "token");
    verify.mockResolvedValue({ email: "owner@example.com" });
    expect(await requireAdmin()).toEqual({ email: "owner@example.com" });
    expect(verify).toHaveBeenCalledWith("token", { teamDomain: "team.example", audience: "aud" });
  });

  it.each(["staging", "production", "test", ""])("is not found without a valid token on %j", async (name) => {
    vars.ENVIRONMENT = name;
    await expect(requireAdmin()).rejects.toThrow("NOT_FOUND");
  });

  it("needs no token in local development", async () => {
    vars.ENVIRONMENT = "development";
    expect(await requireAdmin()).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });
});
