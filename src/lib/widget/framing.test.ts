import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

const policy = (path: string) =>
  proxy(new NextRequest(`https://portal.example${path}`)).headers.get("Content-Security-Policy");

describe("framing", () => {
  it.each(["/vidin/acme", "/vidin/acme?color=%23ff0000"])("lets any site embed %s", (path) => {
    expect(policy(path)).toBeNull();
  });

  it.each([
    "/",
    "/minu",
    "/minu/acme",
    "/minu/acme/jaga",
    "/admin",
    "/admin/companies",
    "/broneeri/acme",
    "/broneering/token",
    "/rendifirma/acme/broneeri",
    "/sisene",
    "/api/health",
    "/widget/v1.js",
    "/vidin",
    "/vidinad",
    "/minu/vidin/acme",
    "/vidin/../minu",
  ])("refuses to let another site frame %s", (path) => {
    expect(policy(path)).toBe("frame-ancestors 'none'");
  });
});
