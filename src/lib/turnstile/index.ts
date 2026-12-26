/** Cloudflare Turnstile check for public forms. Server code only; the widget is `@/components/turnstile`. */
import { getEnv } from "../env";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** Cloudflare's public always-pass test secret, matching the test site key in `wrangler.jsonc`. */
const TEST_SECRET = "1x0000000000000000000000000000000AA";

/** Without a secret, deployed environments refuse every token. */
function secretKey(): string | undefined {
  const env = getEnv() as { ENVIRONMENT?: string; TURNSTILE_SECRET_KEY?: string };
  if (env.TURNSTILE_SECRET_KEY) return env.TURNSTILE_SECRET_KEY;
  return env.ENVIRONMENT === "development" || env.ENVIRONMENT === "test" ? TEST_SECRET : undefined;
}

/** True only when Cloudflare accepts the token. A token works once. Any failure counts as a refusal. */
export async function verifyTurnstile(token: string | null, ip: string | null): Promise<boolean> {
  const secret = secretKey();
  if (!secret) {
    console.error("TURNSTILE_SECRET_KEY is not set, so public forms cannot be sent");
    return false;
  }
  // Cloudflare's tokens are at most 2048 characters.
  if (!token || token.length > 2048) return false;

  const body = new FormData();
  body.set("secret", secret);
  body.set("response", token);
  if (ip) body.set("remoteip", ip);
  try {
    const response = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(5000) });
    return ((await response.json()) as { success?: unknown }).success === true;
  } catch (error) {
    console.error("Turnstile check failed", error instanceof Error ? error.name : typeof error);
    return false;
  }
}
