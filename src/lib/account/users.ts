/** Users, their sessions and login links, and which companies they may see. */
import { and, asc, eq, gte } from "drizzle-orm";
import { accountUser, company, companyUser, loginToken, session } from "@/lib/db/schema";
import { NON_PUBLIC_STATUSES } from "@/lib/db/validation";
import { message } from "@/lib/directory/format";
import type { AccountDb } from "./db";
import { sendAccountEmail } from "./mail";
import { expiryFrom, LINK_TTL_MS, normalizeEmail, randomToken, SESSION_TTL_MS, sha256 } from "./tokens";

export interface User {
  id: string;
  email: string;
}

export async function findUser(db: AccountDb, email: string): Promise<User | null> {
  const [found] = await db
    .select({ id: accountUser.id, email: accountUser.email })
    .from(accountUser)
    .where(eq(accountUser.email, normalizeEmail(email)));
  return found ?? null;
}

/** The user with this address, created if there is none. */
export async function ensureUser(db: AccountDb, email: string, now: Date): Promise<User> {
  await db
    .insert(accountUser)
    .values({ email: normalizeEmail(email), createdAt: now.toISOString() })
    .onConflictDoNothing();
  return (await findUser(db, email))!;
}

/** Emails a single-use login link. False when the email could not be sent. */
export async function sendLoginLink(db: AccountDb, user: User, origin: string, now: Date): Promise<boolean> {
  const token = randomToken();
  await db.insert(loginToken).values({
    tokenHash: await sha256(token),
    userId: user.id,
    expiresAt: expiryFrom(now, LINK_TTL_MS),
    createdAt: now.toISOString(),
  });
  const link = `${origin}/sisene/kinnita?token=${token}`;
  return sendAccountEmail(user.email, "login-link", message("account.email.login.subject"), message("account.email.login.text", { link }));
}

/** The user of an unused, unexpired link. The link is used up by this. */
export async function consumeLoginToken(db: AccountDb, token: string, now: Date): Promise<string | null> {
  const [used] = await db
    .delete(loginToken)
    .where(and(eq(loginToken.tokenHash, await sha256(token)), gte(loginToken.expiresAt, now.toISOString())))
    .returning({ userId: loginToken.userId });
  return used?.userId ?? null;
}

/** Returns the value for the cookie. */
export async function createSession(db: AccountDb, userId: string, now: Date): Promise<string> {
  const token = randomToken();
  await db.insert(session).values({
    idHash: await sha256(token),
    userId,
    expiresAt: expiryFrom(now, SESSION_TTL_MS),
    createdAt: now.toISOString(),
  });
  return token;
}

export async function findSession(db: AccountDb, token: string, now: Date): Promise<User | null> {
  const [found] = await db
    .select({ id: accountUser.id, email: accountUser.email })
    .from(session)
    .innerJoin(accountUser, eq(accountUser.id, session.userId))
    .where(and(eq(session.idHash, await sha256(token)), gte(session.expiresAt, now.toISOString())));
  return found ?? null;
}

export async function deleteSession(db: AccountDb, token: string): Promise<void> {
  await db.delete(session).where(eq(session.idHash, await sha256(token)));
}

export function linkedCompanies(db: AccountDb, userId: string) {
  return db
    .select({ slug: company.slug, name: company.name, status: company.status })
    .from(companyUser)
    .innerJoin(company, eq(company.id, companyUser.companyId))
    .where(eq(companyUser.userId, userId))
    .orderBy(asc(company.name));
}

/** The company with this slug, if the user is linked to it. */
export async function companyAccess(db: AccountDb, userId: string, slug: string) {
  const [found] = await db
    .select({ id: company.id, slug: company.slug, status: company.status, termsVersion: companyUser.termsVersion })
    .from(companyUser)
    .innerJoin(company, eq(company.id, companyUser.companyId))
    .where(and(eq(companyUser.userId, userId), eq(company.slug, slug)));
  if (!found) return null;
  const { termsVersion, ...rest } = found;
  const hidden = (NON_PUBLIC_STATUSES as readonly string[]).includes(rest.status);
  return {
    ...rest,
    hidden,
    termsAccepted: termsVersion !== null,
    /** The only case in which anything about the company may be changed. */
    editable: rest.status === "claimed" && termsVersion !== null,
  };
}

export type CompanyAccess = NonNullable<Awaited<ReturnType<typeof companyAccess>>>;
