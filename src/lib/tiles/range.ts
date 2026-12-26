/** A single `Range: bytes=...` request, before the object size is known. Matches R2's range option. */
export type RangeSpec = { offset: number; length?: number } | { suffix: number };

/**
 * Parses a `Range` header. Returns `null` when there is no range to honour (missing, not in bytes,
 * malformed or multiple ranges); HTTP then allows answering with the whole file.
 */
export function parseRange(header: string | null): RangeSpec | null {
  const match = header?.trim().match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return null;
  const [, first, last] = match;

  if (first === "") return last === "" ? null : { suffix: Number(last) };
  const offset = Number(first);
  if (last === "") return { offset };
  const end = Number(last);
  return end < offset ? null : { offset, length: end - offset + 1 };
}

/** First and last byte (inclusive) of `spec` in a file of `size` bytes, or `null` if unsatisfiable (416). */
export function resolveRange(spec: RangeSpec, size: number): { start: number; end: number } | null {
  if ("suffix" in spec) {
    if (spec.suffix === 0 || size === 0) return null;
    return { start: Math.max(size - spec.suffix, 0), end: size - 1 };
  }
  if (spec.offset >= size) return null;
  const end = spec.length === undefined ? size - 1 : Math.min(spec.offset + spec.length, size) - 1;
  return { start: spec.offset, end };
}
