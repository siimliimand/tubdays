/**
 * Runs after `calendar-sync`: flags confirmed bookings that now overlap the company's calendar and
 * emails each clash once to the linked users. Changes neither. Logs carry ids, never addresses.
 */
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { appOrigin } from "@/lib/account/mail";
import { createDb } from "@/lib/db/client";
import { accountUser, bookingConflict, companyUser } from "@/lib/db/schema";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { sendEmail } from "@/lib/email";
import { deliveryAddress } from "@/lib/email/recipient";
import { currentClashes, type Clash } from "./clashes";
import { clashEmail } from "./email";

type JobDb = ReturnType<typeof createDb>;

export async function flagConflicts({ env, now }: { env: Cloudflare.Env; now: Date }): Promise<void> {
  const db = createDb(env.DB);
  const at = now.toISOString();

  for (const clash of await currentClashes(db, now)) {
    const row = eq(bookingConflict.bookingId, clash.bookingId);
    await db.insert(bookingConflict).values({ bookingId: clash.bookingId, detectedAt: at }).onConflictDoNothing();
    // Marked before sending: another run at the same time gets nothing back and leaves it alone.
    const claimed = await db
      .update(bookingConflict)
      .set({ emailedAt: at })
      .where(and(row, isNull(bookingConflict.emailedAt), isNull(bookingConflict.dismissedAt)))
      .returning({ id: bookingConflict.bookingId });
    // Without the mark the next run tries again.
    if (claimed.length && !(await tell(db, env, clash))) {
      await db.update(bookingConflict).set({ emailedAt: null }).where(row);
    }
  }
}

/** True once the email has reached at least one of the company's users. */
async function tell(db: JobDb, env: Cloudflare.Env, clash: Clash): Promise<boolean> {
  const users = await db
    .select({ id: accountUser.id, email: accountUser.email })
    .from(companyUser)
    .innerJoin(accountUser, eq(accountUser.id, companyUser.userId))
    .where(and(eq(companyUser.companyId, clash.companyId), isNotNull(companyUser.termsVersion)));
  const email = clashEmail({
    ...clash,
    dashboardUrl: `${appOrigin(env.ENVIRONMENT, null)}/minu/${encodeURIComponent(clash.slug)}`,
    contact: CONTACT_EMAIL,
  });

  let sent = false;
  for (const user of users) {
    const to = deliveryAddress(env, user.email);
    if (!to) continue;
    try {
      await sendEmail({ ...email, to, replyTo: CONTACT_EMAIL, tag: "booking-conflict" });
      sent = true;
    } catch (error) {
      console.error(
        `Clash of booking ${clash.bookingId} not sent to user ${user.id}`,
        error instanceof Error ? error.name : typeof error,
      );
    }
  }
  return sent;
}
