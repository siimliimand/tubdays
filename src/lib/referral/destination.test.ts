import { describe, expect, it } from "vitest";
import { destinationUrl, goPath, isTarget, mailtoUrl, withUtm } from "./destination";

describe("withUtm", () => {
  it("adds the parameters and keeps the existing query and fragment", () => {
    expect(withUtm("https://acme.example/rent?lang=et#hind")).toBe(
      "https://acme.example/rent?lang=et&utm_source=tubdays.com&utm_medium=referral#hind",
    );
  });

  it("replaces the company's own values for the same parameters", () => {
    expect(withUtm("http://acme.example?utm_source=fb")).toBe(
      "http://acme.example/?utm_source=tubdays.com&utm_medium=referral",
    );
  });

  it("encodes what a header can't hold", () => {
    expect(withUtm("https://tünn.example/õ")).toMatch(/^https:\/\/xn--tnn-hoa\.example\/%C3%B5\?/);
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "ftp://acme.example", "acme.example", ""])(
    "refuses %j",
    (value) => expect(withUtm(value)).toBeNull(),
  );
});

describe("mailtoUrl", () => {
  it("builds a mailto link", () => {
    expect(mailtoUrl(" info@acme.example ")).toBe("mailto:info@acme.example");
  });

  it.each(["info@acme.example?bcc=x@evil.example", "a@b.example,c@d.example", "not an email", "a@b@c"])(
    "refuses %j",
    (value) => expect(mailtoUrl(value)).toBeNull(),
  );
});

describe("destinations", () => {
  it("has none for an empty field", () => {
    expect(destinationUrl("website", null)).toBeNull();
    expect(destinationUrl("email", "")).toBeNull();
  });

  it("knows the allowed targets", () => {
    expect(isTarget("instagram")).toBe(true);
    for (const value of ["phone", "url", "toString", "", null]) expect(isTarget(value)).toBe(false);
  });

  it("encodes the page in the tracked path", () => {
    expect(goPath("acme", "website", "/rendifirma/acme")).toBe("/go/acme?to=website&from=%2Frendifirma%2Facme");
  });
});
