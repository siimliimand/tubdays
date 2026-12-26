/** `base`, or `base-2`, `base-3`… if taken. `base` comes from `slugify` in `src/lib/geo`. */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
