import { waitUntil } from "cloudflare:workers";
import { createDb } from "../db/client";
import { recordReferralEvent } from "../db/referral";
import type { ReferralEventInput } from "../db/validation";
import { getBinding } from "../env";
import { isCrawler } from "./crawler";
import { cleanFrom } from "./from";

/**
 * Counts what a person did, after the response: HEAD requests and crawlers are not counted, and a
 * failure is only logged. The user agent is looked at here and nowhere kept.
 */
export function countEvent(request: Request, companyId: string, type: ReferralEventInput["type"], from: unknown): void {
  if (request.method === "HEAD" || isCrawler(request.headers.get("user-agent"))) return;
  waitUntil(record({ companyId, type, page: cleanFrom(from) }));
}

async function record(event: ReferralEventInput) {
  try {
    await recordReferralEvent(createDb(getBinding("DB")), event);
  } catch (error) {
    console.error(`Referral event "${event.type}" not recorded`, error);
  }
}
