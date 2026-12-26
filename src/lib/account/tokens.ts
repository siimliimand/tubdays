/**
 * Secrets, their hashes and their lifetimes. Only hashes are stored: a copy of the database must not
 * log anyone in. A thing is expired when `now` is past its `expiresAt`; at that exact instant it is
 * still valid.
 */
export const CODE_TTL_MS = 15 * 60_000;
export const LINK_TTL_MS = 15 * 60_000;
export const SESSION_TTL_MS = 30 * 86_400_000;
export const CODE_MAX_TRIES = 5;
/** Claim codes per company in any 24 hours. */
export const CODES_PER_DAY = 3;
export const DAY_MS = 86_400_000;

/** 256 random bits, safe in a URL and in a cookie. */
export function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

/** Six digits, each code equally likely. */
export function randomCode(): string {
  const value = new Uint32Array(1);
  // Above this the remainder would favour the low codes.
  const limit = 2 ** 32 - (2 ** 32 % 1_000_000);
  do crypto.getRandomValues(value);
  while (value[0] >= limit);
  return String(value[0] % 1_000_000).padStart(6, "0");
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const expiryFrom = (now: Date, ttlMs: number): string => new Date(now.getTime() + ttlMs).toISOString();

export const isExpired = (expiresAt: string, now: Date): boolean => now.toISOString() > expiresAt;

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

/** "info@firma.ee" as "in•••@firma.ee": enough to recognise it, not to learn it. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return `${email.slice(0, Math.min(2, at - 1))}•••${email.slice(at)}`;
}
