/**
 * Removes EXIF (with any GPS position) and XMP from a WebP file. The Images binding offers no
 * metadata setting and Cloudflare's docs don't promise what its WebP output keeps, so nothing is
 * stored without passing through here.
 *
 * A WebP file is "RIFF", a length, "WEBP" and then chunks of a four-letter name, a length and data
 * padded to an even size. An extended file says in `VP8X` which optional chunks it has.
 */
const EXIF_FLAG = 0x08;
const XMP_FLAG = 0x04;

const nameAt = (bytes: Uint8Array, at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));

/** Throws on anything that isn't a complete WebP file. */
export function stripWebpMetadata(input: Uint8Array): Uint8Array<ArrayBuffer> {
  if (input.byteLength < 12 || nameAt(input, 0) !== "RIFF" || nameAt(input, 8) !== "WEBP") {
    throw new Error("Not a WebP file");
  }
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const end = 8 + view.getUint32(4, true);
  if (end > input.byteLength) throw new Error("Truncated WebP file");

  const output = new Uint8Array(end);
  output.set(input.subarray(0, 12));
  let length = 12;

  for (let at = 12; at < end; ) {
    if (at + 8 > end) throw new Error("Truncated WebP chunk");
    const name = nameAt(input, at);
    const size = view.getUint32(at + 4, true);
    const next = at + 8 + size + (size % 2);
    if (at + 8 + size > end) throw new Error("Truncated WebP chunk");
    if (name !== "EXIF" && name !== "XMP ") {
      output.set(input.subarray(at, Math.min(next, end)), length);
      if (name === "VP8X") output[length + 8] &= ~(EXIF_FLAG | XMP_FLAG);
      length += next - at;
    }
    at = next;
  }

  new DataView(output.buffer).setUint32(4, length - 8, true);
  return output.slice(0, length);
}
