import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PortalChrome } from "./PortalChrome";

const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

const chrome = (pathname: string) => {
  route.pathname = pathname;
  return renderToStaticMarkup(<PortalChrome>header</PortalChrome>);
};

describe("PortalChrome", () => {
  it.each(["/broneeri/acme", "/vidin/acme", "/broneering/token"])("is absent on %s", (pathname) => {
    expect(chrome(pathname)).toBe("");
  });

  it.each(["/", "/rendifirma/acme", "/rendifirma/acme/broneeri", "/minu/acme/jaga", "/broneeringud"])(
    "is shown on %s",
    (pathname) => {
      expect(chrome(pathname)).toBe("header");
    },
  );

  it("can be left out on other paths only", () => {
    const only = (pathname: string) => {
      route.pathname = pathname;
      return renderToStaticMarkup(<PortalChrome hiddenOn={["/broneering/"]}>beacon</PortalChrome>);
    };
    expect(only("/broneering/token")).toBe("");
    expect(only("/broneeri/acme")).toBe("beacon");
    expect(only("/vidin/acme")).toBe("beacon");
  });
});
