/** Proving that a company page is yours, and the admin's side of it. */
import { and, asc, count, desc, eq, gt, inArray, lt, notInArray } from "drizzle-orm";
import { withdrawCompany } from "@/lib/admin/companies";
import {
  accountUser,
  claimRequest,
  company,
  companyAudit,
  companyUser,
  loginToken,
  outreach,
  session,
} from "@/lib/db/schema";
import { NON_PUBLIC_STATUSES } from "@/lib/db/validation";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import type { AccountDb } from "./db";
import type { ManualClaimInput } from "./forms";
import { sendAccountEmail } from "./mail";
import { TERMS_VERSION } from "./terms";
import {
  CODE_MAX_TRIES,
  CODE_TTL_MS,
  CODES_PER_DAY,
  DAY_MS,
  expiryFrom,
  isExpired,
  normalizeEmail,
  randomCode,
  randomToken,
  sha256,
} from "./tokens";
import { ensureUser, sendLoginLink, type User } from "./users";

/** A public company as claiming sees it. Hidden and removed ones are not found. */
export async function claimTarget(db: AccountDb, slug: string) {
  const [found] = await db
    .select({ id: company.id, slug: company.slug, name: company.name, email: company.email, status: company.status })
    .from(company)
    .where(and(eq(company.slug, slug), notInArray(company.status, [...NON_PUBLIC_STATUSES])));
  return found ?? null;
}

export type ClaimTarget = NonNullable<Awaited<ReturnType<typeof claimTarget>>>;

const codeHash = (requestId: string, code: string) => sha256(`${requestId}:${code}`);

/** The latest code this browser asked for, unless it can no longer be used. */
export async function pendingCode(db: AccountDb, companyId: string, browserToken: string, now: Date) {
  const [latest] = await db
    .select()
    .from(claimRequest)
    .where(
      and(
        eq(claimRequest.companyId, companyId),
        eq(claimRequest.kind, "code"),
        eq(claimRequest.browserHash, await sha256(browserToken)),
      ),
    )
    .orderBy(desc(claimRequest.createdAt))
    .limit(1);
  const usable =
    latest &&
    latest.status === "pending" &&
    latest.attempts < CODE_MAX_TRIES &&
    !isExpired(latest.expiresAt!, now);
  return usable ? latest : null;
}

export type CodeRequest =
  | { ok: true; browserToken: string }
  | { ok: false; reason: "unavailable" | "cap" | "mail" };

/**
 * Sends a code to the company's listed address, never to one the visitor typed. The caller has made
 * sure that the company terms were accepted.
 */
export async function requestCode(
  db: AccountDb,
  target: ClaimTarget,
  browserToken: string | undefined,
  now = new Date(),
): Promise<CodeRequest> {
  if (target.status !== "unclaimed" || !target.email) return { ok: false, reason: "unavailable" };

  const token = browserToken || randomToken();
  const id = crypto.randomUUID();
  const code = randomCode();
  await db.insert(claimRequest).values({
    id,
    companyId: target.id,
    kind: "code",
    email: normalizeEmail(target.email),
    codeHash: await codeHash(id, code),
    browserHash: await sha256(token),
    expiresAt: expiryFrom(now, CODE_TTL_MS),
    termsVersion: TERMS_VERSION,
    createdAt: now.toISOString(),
  });
  // Stored first and counted after, so that requests arriving together can't all slip under the cap.
  const [{ sent }] = await db
    .select({ sent: count() })
    .from(claimRequest)
    .where(
      and(
        eq(claimRequest.companyId, target.id),
        eq(claimRequest.kind, "code"),
        gt(claimRequest.createdAt, new Date(now.getTime() - DAY_MS).toISOString()),
      ),
    );
  const drop = () => db.delete(claimRequest).where(eq(claimRequest.id, id));
  if (sent > CODES_PER_DAY) {
    await drop();
    return { ok: false, reason: "cap" };
  }

  const delivered = await sendAccountEmail(
    target.email,
    "claim-code",
    message("account.email.code.subject", { code }),
    message("account.email.code.text", { company: target.name, code }),
  );
  if (!delivered) {
    await drop();
    return { ok: false, reason: "mail" };
  }
  return { ok: true, browserToken: token };
}

/** Takes an unclaimed company for claiming. False when it no longer is one. */
async function markClaimed(db: AccountDb, companyId: string, now: Date): Promise<boolean> {
  const taken = await db
    .update(company)
    .set({ status: "claimed", dataSource: "company", updatedAt: now.toISOString() })
    .where(and(eq(company.id, companyId), eq(company.status, "unclaimed")))
    .returning({ id: company.id });
  return taken.length > 0;
}

/** Links the user as the only one of a company that has just been marked claimed. */
async function linkUser(
  db: AccountDb,
  companyId: string,
  user: User,
  terms: { version: string; acceptedAt: string } | null,
  now: Date,
) {
  await db.batch([
    // Left over if the admin set the company back to unclaimed; they must not get in again with this claim.
    db.delete(companyUser).where(eq(companyUser.companyId, companyId)),
    db.insert(companyUser).values({
      companyId,
      userId: user.id,
      termsVersion: terms?.version ?? null,
      termsAcceptedAt: terms?.acceptedAt ?? null,
      createdAt: now.toISOString(),
    }),
    db
      .insert(outreach)
      .values({ companyId, status: "claimed" })
      .onConflictDoUpdate({ target: outreach.companyId, set: { status: "claimed" } }),
    db.insert(companyAudit).values({ companyId, userId: user.id, action: "claimed", createdAt: now.toISOString() }),
  ]);
}

export type CodeResult = { ok: true; userId: string } | { ok: false; reason: "wrong" | "expired" | "taken" };

export async function verifyCode(
  db: AccountDb,
  target: ClaimTarget,
  browserToken: string,
  code: string,
  now = new Date(),
): Promise<CodeResult> {
  const request = await pendingCode(db, target.id, browserToken, now);
  if (!request) return { ok: false, reason: "expired" };

  // Counted before comparing, in one statement, so that parallel guesses can't share a try.
  const [tried] = await db
    .update(claimRequest)
    .set({ attempts: request.attempts + 1 })
    .where(
      and(
        eq(claimRequest.id, request.id),
        eq(claimRequest.attempts, request.attempts),
        lt(claimRequest.attempts, CODE_MAX_TRIES),
      ),
    )
    .returning({ attempts: claimRequest.attempts });
  if (!tried) return { ok: false, reason: "wrong" };
  if (request.codeHash !== (await codeHash(request.id, code))) {
    return { ok: false, reason: tried.attempts >= CODE_MAX_TRIES ? "expired" : "wrong" };
  }

  if (!(await markClaimed(db, target.id, now))) return { ok: false, reason: "taken" };
  const user = await ensureUser(db, request.email!, now);
  await linkUser(db, target.id, user, { version: request.termsVersion!, acceptedAt: request.createdAt }, now);
  await db
    .update(claimRequest)
    .set({ status: "approved", decidedAt: now.toISOString(), codeHash: null })
    .where(eq(claimRequest.id, request.id));
  return { ok: true, userId: user.id };
}

export async function requestManualClaim(db: AccountDb, companyId: string, input: ManualClaimInput, now = new Date()) {
  await db.insert(claimRequest).values({ companyId, kind: "manual", ...input, createdAt: now.toISOString() });
}

/** Asks the admin to take the page down. One open request per company is enough. */
export async function requestRemoval(
  db: AccountDb,
  target: { id: string; name: string },
  user: User,
  text: string | null,
  now = new Date(),
): Promise<void> {
  if (await openRemoval(db, target.id)) return;
  await db.insert(claimRequest).values({
    companyId: target.id,
    kind: "removal",
    userId: user.id,
    email: user.email,
    message: text,
    createdAt: now.toISOString(),
  });
  // The request is in the admin's queue even if this can't be sent.
  await sendAccountEmail(
    CONTACT_EMAIL,
    "removal-request",
    message("account.email.removal.subject", { company: target.name }),
    message("account.email.removal.text", { company: target.name }),
  );
}

export async function openRemoval(db: AccountDb, companyId: string): Promise<boolean> {
  const rows = await db
    .select({ id: claimRequest.id })
    .from(claimRequest)
    .where(
      and(eq(claimRequest.companyId, companyId), eq(claimRequest.kind, "removal"), eq(claimRequest.status, "pending")),
    )
    .limit(1);
  return rows.length > 0;
}

async function pendingRequest(db: AccountDb, id: string, kinds: ("manual" | "removal")[]) {
  const [found] = await db
    .select()
    .from(claimRequest)
    .where(and(eq(claimRequest.id, id), eq(claimRequest.status, "pending"), inArray(claimRequest.kind, kinds)));
  return found ?? null;
}

const decide = (db: AccountDb, id: string, status: "approved" | "rejected", now: Date) =>
  db.update(claimRequest).set({ status, decidedAt: now.toISOString() }).where(eq(claimRequest.id, id));

export type AdminResult = { ok: true } | { ok: false; reason: "notPending" | "notClaimable" | "mail" };

/** After the admin has checked by phone: links the address and sends it a login link. */
export async function approveClaim(
  db: AccountDb,
  requestId: string,
  email: string,
  origin: string,
  now = new Date(),
): Promise<AdminResult> {
  const request = await pendingRequest(db, requestId, ["manual"]);
  if (!request) return { ok: false, reason: "notPending" };
  if (!(await markClaimed(db, request.companyId, now))) return { ok: false, reason: "notClaimable" };
  const user = await ensureUser(db, email, now);
  // No terms yet: the user accepts them at first login, before anything can be edited.
  await linkUser(db, request.companyId, user, null, now);
  await decide(db, requestId, "approved", now);
  return (await sendLoginLink(db, user, origin, now)) ? { ok: true } : { ok: false, reason: "mail" };
}

export async function rejectRequest(db: AccountDb, requestId: string, now = new Date()): Promise<AdminResult> {
  if (!(await pendingRequest(db, requestId, ["manual", "removal"]))) return { ok: false, reason: "notPending" };
  await decide(db, requestId, "rejected", now);
  return { ok: true };
}

/** Carries out a removal request. */
export async function removePage(db: AccountDb, requestId: string, now = new Date()): Promise<AdminResult> {
  const request = await pendingRequest(db, requestId, ["removal"]);
  if (!request) return { ok: false, reason: "notPending" };
  await withdrawCompany(db, request.companyId, "removed", now);
  await decide(db, requestId, "approved", now);
  return { ok: true };
}

/** Ends a user's access to a company. Without any user left, the company is unclaimed again. */
export async function unlinkUser(db: AccountDb, companyId: string, userId: string, now = new Date()): Promise<AdminResult> {
  const removed = await db
    .delete(companyUser)
    .where(and(eq(companyUser.companyId, companyId), eq(companyUser.userId, userId)))
    .returning({ userId: companyUser.userId });
  if (!removed.length) return { ok: false, reason: "notPending" };
  await db.insert(companyAudit).values({ companyId, userId, action: "unlinked", createdAt: now.toISOString() });

  const [others] = await db.select({ n: count() }).from(companyUser).where(eq(companyUser.companyId, companyId));
  if (!others.n) {
    // As when the admin sets it back by hand: imports may update it again. A hidden page stays hidden.
    await db
      .update(company)
      .set({ status: "unclaimed", dataSource: "public", updatedAt: now.toISOString() })
      .where(and(eq(company.id, companyId), eq(company.status, "claimed")));
  }
  const [own] = await db.select({ n: count() }).from(companyUser).where(eq(companyUser.userId, userId));
  if (!own.n) {
    await db.batch([
      db.delete(session).where(eq(session.userId, userId)),
      db.delete(loginToken).where(eq(loginToken.userId, userId)),
    ]);
  }
  return { ok: true };
}

/** What the admin has to decide, and everyone who has access, so that a wrong claim can be undone. */
export async function claimQueue(db: AccountDb) {
  const [requests, links] = await Promise.all([
    db
      .select({
        id: claimRequest.id,
        kind: claimRequest.kind,
        name: claimRequest.name,
        email: claimRequest.email,
        phone: claimRequest.phone,
        message: claimRequest.message,
        createdAt: claimRequest.createdAt,
        companyId: company.id,
        companyName: company.name,
        companyPhone: company.phone,
        companyStatus: company.status,
      })
      .from(claimRequest)
      .innerJoin(company, eq(company.id, claimRequest.companyId))
      .where(and(eq(claimRequest.status, "pending"), inArray(claimRequest.kind, ["manual", "removal"])))
      .orderBy(asc(claimRequest.createdAt)),
    db
      .select({
        companyId: company.id,
        companyName: company.name,
        userId: accountUser.id,
        email: accountUser.email,
        linkedAt: companyUser.createdAt,
        termsAcceptedAt: companyUser.termsAcceptedAt,
      })
      .from(companyUser)
      .innerJoin(company, eq(company.id, companyUser.companyId))
      .innerJoin(accountUser, eq(accountUser.id, companyUser.userId))
      .orderBy(desc(companyUser.createdAt)),
  ]);
  return { requests, links };
}
