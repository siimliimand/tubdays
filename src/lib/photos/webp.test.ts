import { describe, expect, it } from "vitest";
import { stripWebpMetadata } from "./webp";

const ascii = (value: string) => [...value].map((c) => c.charCodeAt(0));
const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
const chunk = (name: string, data: number[]) => [...ascii(name), ...u32(data.length), ...data, ...(data.length % 2 ? [0] : [])];
const webp = (...chunks: number[][]) => {
  const body = chunks.flat();
  return new Uint8Array([...ascii("RIFF"), ...u32(body.length + 4), ...ascii("WEBP"), ...body]);
};

// ICC (0x20), alpha (0x10), EXIF (0x08) and XMP (0x04).
const vp8x = (flags: number) => chunk("VP8X", [flags, 0, 0, 0, 9, 0, 0, 9, 0, 0]);

describe("stripWebpMetadata", () => {
  it("drops EXIF and XMP and their flags, and keeps the picture and the colour profile", () => {
    const picture = chunk("VP8 ", [1, 2, 3]);
    const profile = chunk("ICCP", [7, 7]);
    const input = webp(vp8x(0x3c), profile, picture, chunk("EXIF", ascii("GPS 58.38")), chunk("XMP ", ascii("<x/>")));
    expect(stripWebpMetadata(input)).toEqual(webp(vp8x(0x30), profile, picture));
  });

  it("leaves a plain file as it is", () => {
    const input = webp(chunk("VP8 ", [1, 2, 3, 4]));
    expect(stripWebpMetadata(input)).toEqual(input);
  });

  it.each([
    ["another format", new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0])],
    ["a truncated file", webp(chunk("VP8 ", [1, 2, 3, 4])).slice(0, 18)],
    ["a chunk longer than the file", webp([...ascii("VP8 "), ...u32(100), 1, 2])],
  ])("throws on %s", (_name, bytes) => {
    expect(() => stripWebpMetadata(bytes)).toThrow();
  });
});
