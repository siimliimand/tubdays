import { describe, expect, it } from "vitest";
import { cleanFrom } from "./from";

describe("cleanFrom", () => {
  it.each([
    ["/", "/"],
    ["/rendifirma/acme", "/rendifirma/acme"],
    ["/tynni-rent/p%C3%A4rnu", "/tynni-rent/p%C3%A4rnu"],
    ["/otsi?asukoht=Keila&lat=59.3", "/otsi"],
    ["/rendifirma/acme#hinnad", "/rendifirma/acme"],
  ])("keeps the path of %s", (from, page) => expect(cleanFrom(from)).toBe(page));

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "evil.example",
    "mailto:mari@example.com",
    "/mari@example.com",
    "/a b",
    "/a\r\nb",
    `/${"a".repeat(200)}`,
    "",
    null,
    undefined,
    42,
  ])("turns %j into /", (from) => expect(cleanFrom(from)).toBe("/"));
});
