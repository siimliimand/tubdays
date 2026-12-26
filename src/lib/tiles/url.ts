import { getBinding } from "@/lib/env";

/**
 * URL of the current tile file (`TILES_FILE` in wrangler.jsonc), to pass to the map component.
 * Server code only, and call it at request time (after `connection()` or similar), otherwise
 * the value is baked in at build time.
 */
export function getTilesUrl(): string {
  return `/tiles/${getBinding("TILES_FILE")}`;
}
