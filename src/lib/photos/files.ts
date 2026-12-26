/** What may be uploaded, and where the stored files are. Pure, so both the browser and the Worker use it. */

export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTOS = 8;

/** Stored widths in pixels. A smaller picture is not enlarged. */
export const WIDTHS = { card: 480, page: 1600 } as const;
export type PhotoSize = keyof typeof WIDTHS;
export const PHOTO_SIZES = Object.keys(WIDTHS) as PhotoSize[];
export const isPhotoSize = (value: string): value is PhotoSize => Object.hasOwn(WIDTHS, value);

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AcceptedType = (typeof ACCEPTED_TYPES)[number];

const startsWith = (bytes: Uint8Array, signature: readonly number[], at = 0) =>
  signature.every((byte, i) => bytes[at + i] === byte);

/** By content: the file's name and declared type say nothing about what is in it. */
export function sniffType(bytes: Uint8Array): AcceptedType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  // "RIFF", four bytes of length, "WEBP".
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

export type FileRefusal = "size" | "type";

export function checkFile(bytes: Uint8Array): FileRefusal | null {
  if (bytes.byteLength > MAX_BYTES) return "size";
  return sniffType(bytes) ? null : "type";
}

export const PHOTO_PREFIX = "photos/";
export const photoKey = (companyId: string, id: string, size: PhotoSize) =>
  `${PHOTO_PREFIX}${companyId}/${id}-${size}.webp`;

/** The photo a stored object belongs to, or `null` when the key isn't one of ours. */
export function photoIdOfKey(key: string): string | null {
  return /^photos\/[^/]+\/([^/]+)-(?:card|page)\.webp$/.exec(key)?.[1] ?? null;
}

export const photoUrl = (id: string, size: PhotoSize) => `/photos/${encodeURIComponent(id)}/${size}`;
