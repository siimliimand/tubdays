import { describe, expect, it } from "vitest";
import {
  CODE_TTL_MS,
  expiryFrom,
  isExpired,
  maskEmail,
  normalizeEmail,
  randomCode,
  randomToken,
  SESSION_TTL_MS,
  sha256,
} from "./tokens";

const now = new Date("2027-04-10T12:00:00.000Z");
const at = (ms: number) => new Date(now.getTime() + ms);

describe("expiry", () => {
  it.each([
    ["a code", CODE_TTL_MS, 15 * 60_000],
    ["a session", SESSION_TTL_MS, 30 * 86_400_000],
  ])("keeps %s to the last millisecond and no longer", (_what, ttl, expected) => {
    expect(ttl).toBe(expected);
    const expiresAt = expiryFrom(now, ttl);
    expect(isExpired(expiresAt, at(ttl - 1))).toBe(false);
    expect(isExpired(expiresAt, at(ttl))).toBe(false);
    expect(isExpired(expiresAt, at(ttl + 1))).toBe(true);
  });
});

it("makes six-digit codes, leading zeros included", () => {
  const codes = Array.from({ length: 500 }, randomCode);
  for (const code of codes) expect(code).toMatch(/^\d{6}$/);
  expect(new Set(codes).size).toBeGreaterThan(450);
});

it("makes long tokens that fit a URL", () => {
  const token = randomToken();
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(randomToken()).not.toBe(token);
});

it("hashes with SHA-256", async () => {
  expect(await sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

it("masks an address without giving it away", () => {
  expect(maskEmail("info@firma.ee")).toBe("in•••@firma.ee");
  expect(maskEmail("ab@firma.ee")).toBe("a•••@firma.ee");
  expect(maskEmail("a@firma.ee")).toBe("•••@firma.ee");
});

it("normalizes an address", () => {
  expect(normalizeEmail("  Info@Firma.EE ")).toBe("info@firma.ee");
});
