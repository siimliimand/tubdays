import type { Db } from "./client";
import { referralEvent } from "./schema";
import { referralEventSchema, type ReferralEventInput } from "./validation";

/**
 * Records one referral event. Accepts only the listed fields and throws on anything else. The query
 * string and fragment are cut from `page`, because search URLs contain the customer's address.
 */
export async function recordReferralEvent(db: Db, input: ReferralEventInput, now = new Date()): Promise<void> {
  const event = referralEventSchema.parse(input);
  await db.insert(referralEvent).values({
    ...event,
    page: event.page.split(/[?#]/, 1)[0],
    createdAt: now.toISOString(),
  });
}
