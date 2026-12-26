/**
 * Verifies the JWT that Cloudflare Access adds to requests (`Cf-Access-Jwt-Assertion`).
 * Access protects paths at the edge; checking the signature here as well means a URL that
 * slips past the Access path rule, or a forged header, still gets nothing.
 */

export interface AccessConfig {
  /** For example `my-team.cloudflareaccess.com`. */
  teamDomain: string;
  /** Application Audience (AUD) tag. */
  audience: string;
}

export interface AccessIdentity {
  email: string;
}

export type FetchKeys = (teamDomain: string) => Promise<(JsonWebKey & { kid?: string })[]>;

const fetchAccessKeys: FetchKeys = async (teamDomain) => {
  const response = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error(`Access certs: HTTP ${response.status}`);
  return ((await response.json()) as { keys: (JsonWebKey & { kid?: string })[] }).keys;
};

function decode(part: string): Uint8Array<ArrayBuffer> {
  const binary = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeJson(part: string): Record<string, unknown> {
  return JSON.parse(new TextDecoder().decode(decode(part)));
}

/** Returns the signed-in identity, or `null` for any missing, invalid or expired token. Never throws. */
export async function verifyAccessJwt(
  token: string | null | undefined,
  config: AccessConfig,
  { fetchKeys = fetchAccessKeys, now = Date.now() }: { fetchKeys?: FetchKeys; now?: number } = {},
): Promise<AccessIdentity | null> {
  if (!token || !config.teamDomain || !config.audience) return null;
  try {
    const [header64, payload64, signature64, extra] = token.split(".");
    if (!header64 || !payload64 || !signature64 || extra !== undefined) return null;

    const header = decodeJson(header64);
    if (header.alg !== "RS256") return null;

    const jwk = (await fetchKeys(config.teamDomain)).find((key) => key.kid === header.kid);
    if (!jwk) return null;

    const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("jwk", jwk, algorithm, false, ["verify"]);
    const signed = new TextEncoder().encode(`${header64}.${payload64}`);
    if (!(await crypto.subtle.verify(algorithm, key, decode(signature64), signed))) return null;

    const claims = decodeJson(payload64);
    const seconds = now / 1000;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== `https://${config.teamDomain}`) return null;
    if (!audiences.includes(config.audience)) return null;
    if (typeof claims.exp !== "number" || claims.exp <= seconds) return null;
    if (typeof claims.nbf === "number" && claims.nbf > seconds + 60) return null;
    if (typeof claims.email !== "string") return null;

    return { email: claims.email };
  } catch {
    return null;
  }
}
