/**
 * Calendar links at rest: AES-GCM under `FEED_KEY`, 32 random bytes in base64. A database export
 * holds no usable link. Stored as `v1.<iv>.<ciphertext>`.
 */
const PREFIX = "v1";
const IV_BYTES = 12;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

/** Throws when the key is missing or not 32 bytes. The message never holds the key. */
export async function importFeedKey(secret: string | undefined): Promise<CryptoKey> {
  let bytes: Uint8Array<ArrayBuffer> | undefined;
  try {
    bytes = fromBase64(secret?.trim() ?? "");
  } catch {
    // Not base64.
  }
  if (bytes?.length !== 32) throw new Error("FEED_KEY must be 32 bytes in base64 (openssl rand -base64 32)");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptFeedUrl(key: CryptoKey, url: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(url));
  return [PREFIX, toBase64(iv), toBase64(new Uint8Array(data))].join(".");
}

/** `null` when the value was written with another key or has been changed. */
export async function decryptFeedUrl(key: CryptoKey, stored: string): Promise<string | null> {
  const [prefix, iv, data] = stored.split(".");
  if (prefix !== PREFIX || !iv || !data) return null;
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, key, fromBase64(data));
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}
