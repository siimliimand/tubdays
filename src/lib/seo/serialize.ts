const UNSAFE = /[<>&\u2028\u2029]/g;

/**
 * JSON that is safe inside `<script type="application/ld+json">`. The characters are written as
 * `\uXXXX` escapes, so the parsed value doesn't change.
 */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(UNSAFE, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
}
