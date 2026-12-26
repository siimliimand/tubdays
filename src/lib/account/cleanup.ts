/** The daily deletion of what has expired. The privacy page states these periods. */
import { and, eq, lt, ne, or } from "drizzle-orm";
import { claimRequest, loginToken, session } from "@/lib/db/schema";
import type { AccountDb } from "./db";
import { DAY_MS } from "./tokens";

/** How long a decided claim or removal request is kept. */
export const REQUEST_KEEP_DAYS = 365;

export async function cleanupAccounts(db: AccountDb, now: Date): Promise<void> {
  const instant = now.toISOString();
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString();
  await db.batch([
    db.delete(loginToken).where(lt(loginToken.expiresAt, instant)),
    db.delete(session).where(lt(session.expiresAt, instant)),
    db.delete(claimRequest).where(
      or(
        // Unused codes are kept a day, which is what the daily cap counts.
        and(eq(claimRequest.kind, "code"), eq(claimRequest.status, "pending"), lt(claimRequest.createdAt, ago(1))),
        and(ne(claimRequest.status, "pending"), lt(claimRequest.decidedAt, ago(REQUEST_KEEP_DAYS))),
      ),
    ),
  ]);
}
