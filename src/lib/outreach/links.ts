/**
 * The "stop these emails" links. They are signed with `LINK_KEY` instead of being stored, so they keep
 * working for as long as the key does and nobody can make one for another company or person.
 */
export type LinkTarget =
  | { kind: "optOut"; companyId: string }
  | { kind: "statsOff"; companyId: string; userId: string };

export const OFF_PATH = "/loobu";

/** As JSON, so that no two targets share a message. */
const signed = (target: LinkTarget) =>
  new TextEncoder().encode(
    JSON.stringify([target.kind, target.companyId, target.kind === "statsOff" ? target.userId : null]),
  );

const importKey = (key: string) =>
  crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);

const toBase64Url = (bytes: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** `null` for text that is not base64url. */
function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

/** The path and query of the link; put the origin in front. */
export async function offPath(key: string, target: LinkTarget): Promise<string> {
  const signature = await crypto.subtle.sign("HMAC", await importKey(key), signed(target));
  const query = new URLSearchParams({
    firma: target.companyId,
    ...(target.kind === "statsOff" && { kasutaja: target.userId }),
    s: toBase64Url(signature),
  });
  return `${OFF_PATH}?${query}`;
}

export interface LinkParams {
  firma?: unknown;
  kasutaja?: unknown;
  s?: unknown;
}

/** What the link stops, or `null` when it was not signed with this key. */
export async function readOffLink(key: string | null, { firma, kasutaja, s }: LinkParams): Promise<LinkTarget | null> {
  if (!key || typeof firma !== "string" || typeof s !== "string" || !firma) return null;
  if (kasutaja !== undefined && (typeof kasutaja !== "string" || !kasutaja)) return null;
  const target: LinkTarget =
    kasutaja === undefined
      ? { kind: "optOut", companyId: firma }
      : { kind: "statsOff", companyId: firma, userId: kasutaja };
  const signature = fromBase64Url(s);
  if (!signature) return null;
  return (await crypto.subtle.verify("HMAC", await importKey(key), signature, signed(target))) ? target : null;
}
