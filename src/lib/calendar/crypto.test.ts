import { describe, expect, it } from "vitest";
import { decryptFeedUrl, encryptFeedUrl, importFeedKey } from "./crypto";

const secret = (byte: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(byte)));
const URL_ = "https://calendar.example.com/private-abc123/basic.ics";

describe("feed links", () => {
  it("come back only with the same key", async () => {
    const key = await importFeedKey(secret(1));
    const stored = await encryptFeedUrl(key, URL_);
    expect(stored).not.toContain("example");
    expect(stored).not.toContain("abc123");
    expect(await encryptFeedUrl(key, URL_)).not.toBe(stored);
    expect(await decryptFeedUrl(key, stored)).toBe(URL_);
    expect(await decryptFeedUrl(await importFeedKey(secret(2)), stored)).toBeNull();
  });

  it("are refused when changed or not encrypted", async () => {
    const key = await importFeedKey(secret(1));
    const [prefix, iv, data] = (await encryptFeedUrl(key, URL_)).split(".");
    const changed = `${prefix}.${iv}.${data.startsWith("A") ? "B" : "A"}${data.slice(1)}`;
    expect(await decryptFeedUrl(key, changed)).toBeNull();
    expect(await decryptFeedUrl(key, URL_)).toBeNull();
    expect(await decryptFeedUrl(key, "v1.!!.??")).toBeNull();
  });

  it.each([undefined, "", "short", "not base64!", btoa("x".repeat(31))])("need a 32 byte key, not %s", async (bad) => {
    await expect(importFeedKey(bad)).rejects.toThrow("FEED_KEY");
  });
});
