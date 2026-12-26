import { describe, expect, it } from "vitest";
import { checkFile, isPhotoSize, MAX_BYTES, photoIdOfKey, photoKey, sniffType } from "./files";

const text = (value: string) => new TextEncoder().encode(value);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const WEBP = text("RIFF\0\0\0\0WEBPVP8 ");

describe("sniffType", () => {
  it("knows the three accepted formats by their content", () => {
    expect([sniffType(JPEG), sniffType(PNG), sniffType(WEBP)]).toEqual(["image/jpeg", "image/png", "image/webp"]);
  });

  it.each([
    ["HTML", text("<!doctype html><script>alert(1)</script>")],
    ["SVG", text('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ["HEIC", text("\0\0\0\x18ftypheic")],
    ["GIF", text("GIF89a")],
    ["another RIFF file", text("RIFF\0\0\0\0WAVEfmt ")],
    ["an empty file", new Uint8Array()],
  ])("refuses %s", (_name, bytes) => {
    expect(sniffType(bytes)).toBeNull();
    expect(checkFile(bytes)).toBe("type");
  });
});

describe("checkFile", () => {
  it("accepts up to the limit and no more", () => {
    const at = new Uint8Array(MAX_BYTES);
    at.set(JPEG);
    expect(checkFile(at)).toBeNull();
    const over = new Uint8Array(MAX_BYTES + 1);
    over.set(JPEG);
    expect(checkFile(over)).toBe("size");
  });
});

describe("keys and sizes", () => {
  it("reads the photo back from its own keys only", () => {
    expect(photoIdOfKey(photoKey("c1", "a-b-c", "card"))).toBe("a-b-c");
    expect(photoIdOfKey(photoKey("c1", "a-b-c", "page"))).toBe("a-b-c");
    expect(photoIdOfKey("photos/c1/a-b-c-huge.webp")).toBeNull();
    expect(photoIdOfKey("tiles/estonia.pmtiles")).toBeNull();
  });

  it("knows only its own sizes", () => {
    expect(isPhotoSize("card")).toBe(true);
    expect(isPhotoSize("toString")).toBe(false);
  });
});
