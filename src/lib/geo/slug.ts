/**
 * URL slug for an Estonian name: lowercase ASCII with single hyphens. "Võru" → "voru".
 * Published slugs must not change; see `SLUG_REDIRECTS` in the places dataset.
 */
export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "") // õ ä ö ü š ž are a base letter plus a combining mark
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
