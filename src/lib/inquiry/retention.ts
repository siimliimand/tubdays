/** Deletes inquiries after 12 months (docs/05). Referral events hold no personal data and stay. */
import { lt } from "drizzle-orm";
// Relative imports: the Worker entry loads this file, as it does the other daily jobs.
import { createDb } from "../db/client";
import { inquiry } from "../db/schema";

export const RETENTION_MONTHS = 12;

export async function deleteOldInquiries({ env, now }: { env: Cloudflare.Env; now: Date }): Promise<void> {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  await createDb(env.DB).delete(inquiry).where(lt(inquiry.createdAt, cutoff.toISOString()));
}
