/** The account emails: where their links point, and sending them without reaching real people in staging. */
import { SITE } from "@/lib/directory/site";
import { sendEmail } from "@/lib/email";
import { deliveryAddress } from "@/lib/email/recipient";
import { getEnv } from "@/lib/env";

const STAGING_URL = "https://staging.tubdays.com";

/**
 * The address this deployment is reached at. Deployed environments don't take it from the request, so
 * that a forged Host header can't put a login link on someone else's site.
 */
export function appOrigin(environment: string, host: string | null): string {
  if (environment === "production") return SITE.baseUrl;
  if (environment === "staging") return STAGING_URL;
  return `http://${host ?? "localhost:3001"}`;
}

/** False when the message could not be sent. Having nowhere to send it outside production is not that. */
export async function sendAccountEmail(to: string, tag: string, subject: string, text: string): Promise<boolean> {
  const address = deliveryAddress(getEnv(), to);
  if (!address) return true;
  try {
    await sendEmail({ to: address, subject, text, tag });
    return true;
  } catch (error) {
    // The provider's message may repeat the address.
    console.error(`Email "${tag}" not sent`, error instanceof Error ? error.name : typeof error);
    return false;
  }
}
