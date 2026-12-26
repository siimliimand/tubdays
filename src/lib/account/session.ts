/**
 * The logged-in visitor. Every dashboard page and server action asks here first: actions can be POSTed
 * directly, so a check in a layout or a page would not protect them.
 */
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { accountDb } from "./db";
import { SESSION_TTL_MS } from "./tokens";
import { companyAccess, createSession, deleteSession, findSession, type User } from "./users";

/** `__Host-`: only this exact host can set these, so staging can't plant one on production. */
export const SESSION_COOKIE = "__Host-session";
export const CLAIM_COOKIE = "__Host-claim";

/** Strictly necessary cookies, so no consent is asked for them. */
export const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

export async function startSession(userId: string): Promise<void> {
  const token = await createSession(accountDb(), userId, new Date());
  (await cookies()).set(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: SESSION_TTL_MS / 1000 });
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? findSession(accountDb(), token, new Date()) : null;
}

export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect("/sisene");
}

/** Someone else's company and one that doesn't exist look the same: not found. */
export async function requireCompany(slug: string) {
  const user = await requireUser();
  const access = (await companyAccess(accountDb(), user.id, slug)) ?? notFound();
  return { user, access };
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(accountDb(), token);
  // Deleting is setting an expired cookie, which a `__Host-` name only accepts as `Secure`.
  jar.set(SESSION_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
}
