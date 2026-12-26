import { describe, expect, it } from "vitest";
import { canonicalUrl, hreflang, isNoindexUrl } from "./url";

const base = "https://example.ee";

describe("canonicalUrl", () => {
  it.each([
    ["/", "https://example.ee/"],
    ["/?utm_source=x", "https://example.ee/"],
    ["/tynni-rent/tartu?utm_source=x#hinnad", "https://example.ee/tynni-rent/tartu"],
    ["/Tynni-Rent/Tartu/", "https://example.ee/tynni-rent/tartu"],
    ["tingimused", "https://example.ee/tingimused"],
    ["http://localhost:3000/privaatsus", "https://example.ee/privaatsus"],
    ["/rendifirma/tünn", "https://example.ee/rendifirma/t%C3%BCnn"],
  ])("%s", (input, expected) => {
    expect(canonicalUrl(input, base)).toBe(expected);
  });

  it("accepts a base URL with a trailing slash", () => {
    expect(canonicalUrl("/a", `${base}/`)).toBe("https://example.ee/a");
  });
});

describe("isNoindexUrl", () => {
  it.each(["/otsi", "/otsi?asukoht=tartu", "/OTSI/", "/tynni-rent/tartu?tyyp=puukytte"])("noindex: %s", (url) => {
    expect(isNoindexUrl(url, base)).toBe(true);
  });

  it.each(["/", "/tynni-rent/tartu", "/tynni-rent/tartu?utm_source=x&gclid=1", "/otsingud"])("index: %s", (url) => {
    expect(isNoindexUrl(url, base)).toBe(false);
  });
});

describe("hreflang", () => {
  it("makes absolute URLs with Estonian as the default", () => {
    expect(hreflang({ et: "/tynni-rent/tartu", ru: "/ru/tynni-rent/tartu" }, base)).toEqual({
      et: "https://example.ee/tynni-rent/tartu",
      ru: "https://example.ee/ru/tynni-rent/tartu",
      "x-default": "https://example.ee/tynni-rent/tartu",
    });
  });
});
