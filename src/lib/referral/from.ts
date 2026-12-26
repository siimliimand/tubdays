const MAX_LENGTH = 200;

/** A path on this site. Slugs are ASCII and browsers percent-encode the rest, so nothing else is needed. */
const SITE_PATH = /^\/(?!\/)[\w\-.~%/]*$/;

/**
 * The page a visitor acted on, safe to store: a path on this site without query or fragment, because
 * search URLs contain the customer's address. Anything else becomes `/`.
 */
export function cleanFrom(from: unknown): string {
  if (typeof from !== "string") return "/";
  const path = from.split(/[?#]/, 1)[0];
  return path.length <= MAX_LENGTH && SITE_PATH.test(path) ? path : "/";
}
