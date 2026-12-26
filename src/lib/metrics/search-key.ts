import type { SearchQuery } from "../search/params";

/**
 * Tells one search from another by its dates and place, so that sorting and filtering don't count again. Null
 * without either: that visit is not a search. It stays in the browser and is never sent. Part of the browser bundle.
 */
export function searchKey({ date, until, point }: Pick<SearchQuery, "date" | "until" | "point">): string | null {
  if (!date && !point) return null;
  return [date ?? "", until ?? "", point ? `${point.lat},${point.lng}` : ""].join("|");
}
