/** Scenarios of the company-claim and company-accounts specs. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as adminActions from "@/app/admin/claims/actions";
import { logout } from "@/app/minu/actions";
import MyCompaniesPage from "@/app/minu/page";
import { confirmClaimCode, sendClaimCode, sendManualClaim } from "@/app/noua/[slug]/actions";
import ClaimPage from "@/app/noua/[slug]/page";
import { confirmLogin, requestLogin } from "@/app/sisene/actions";
import ConfirmLoginPage from "@/app/sisene/kinnita/page";
import { ClaimLink } from "@/components/account/ClaimLink";
import { cleanupAccounts } from "@/lib/account/cleanup";
import { requireUser, SESSION_COOKIE } from "@/lib/account/session";
import { TERMS_VERSION } from "@/lib/account/terms";
import { createSession, findSession } from "@/lib/account/users";
import {
  accountUser,
  claimRequest,
  company,
  companyUser,
  loginToken,
  outreach,
  session,
} from "@/lib/db/schema";
import { db, form, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({
  ip: 0,
  admin: null as string | null,
  robot: false,
  cookies: new Map<string, string>(),
  pending: [] as Promise<unknown>[],
  mail: [] as { to: string; subject: string; text: string; tag: string }[],
  recipient: (address: string): string | null => address,
  revalidateTag: vi.fn(),
}));

vi.mock("cloudflare:workers", async (original) => ({
  ...(await original<typeof import("cloudflare:workers")>()),
  waitUntil: (promise: Promise<unknown>) => void mocks.pending.push(promise),
}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({
      host: "portal.test",
      "cf-connecting-ip": `10.0.0.${mocks.ip}`,
      ...(mocks.admin && { "cf-access-jwt-assertion": mocks.admin }),
    }),
  cookies: async () => ({
    get: (name: string) => (mocks.cookies.has(name) ? { name, value: mocks.cookies.get(name)! } : undefined),
    set: (name: string, value: string, options: { maxAge?: number }) =>
      options.maxAge === 0 ? mocks.cookies.delete(name) : mocks.cookies.set(name, value),
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstile: async () => !mocks.robot }));
vi.mock("@/lib/email", () => ({ sendEmail: async (input: (typeof mocks.mail)[number]) => void mocks.mail.push(input) }));
vi.mock("@/lib/email/recipient", () => ({ deliveryAddress: (_env: unknown, to: string) => mocks.recipient(to) }));
// "good" stands for a token that Access signed; anything else goes to the real check.
vi.mock("@/lib/access", async (original) => {
  const real = await original<typeof import("@/lib/access")>();
  return {
    verifyAccessJwt: async (...[token, config]: Parameters<typeof real.verifyAccessJwt>) =>
      token === "good" ? { email: "owner@example.com" } : real.verifyAccessJwt(token, config),
  };
});

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.delete(accountUser);
  await db.insert(company).values([
    row("acme", { name: "Acme", email: "Info@acme.example", phone: "+372 5000 0001" }),
    row("nomail", { name: "Postita" }),
    row("taken", { email: "info@taken.example", status: "claimed", dataSource: "company" }),
    row("hidden", { email: "info@hidden.example", status: "hidden" }),
    row("removed", { email: "info@removed.example", status: "removed" }),
  ]);
  // A new address for the rate limit, so that tests don't use up each other's.
  mocks.ip++;
  mocks.admin = null;
  mocks.robot = false;
  mocks.cookies.clear();
  mocks.pending.length = 0;
  mocks.mail.length = 0;
  mocks.recipient = (address) => address;
  mocks.revalidateTag.mockClear();
});

const companyRow = async (id: string) => (await db.select().from(company).where(eq(company.id, id)))[0];
const links = () => db.select().from(companyUser);
const codeFrom = (mail = mocks.mail.at(-1)!) => /Kood: (\d{6})/.exec(mail.text)![1];
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");

/** Runs an action that may end by redirecting, which the mock does by throwing. */
async function run<T>(action: Promise<T>): Promise<T | string> {
  try {
    return await action;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT ")) return error.message;
    throw error;
  }
}

const ask = (slug = "acme") => run(sendClaimCode({}, form({ slug, terms: "on" })));
const confirm = (code: string, slug = "acme") => run(confirmClaimCode({}, form({ slug, code })));
const page = async (slug: string) =>
  renderToStaticMarkup(await ClaimPage({ params: Promise.resolve({ slug }) }));

/** Moves stored times back, as if that much time had passed. */
async function age(minutes: number) {
  const shift = (value: string) => new Date(Date.parse(value) - minutes * 60_000).toISOString();
  for (const r of await db.select().from(claimRequest)) {
    await db
      .update(claimRequest)
      .set({ createdAt: shift(r.createdAt), expiresAt: r.expiresAt && shift(r.expiresAt) })
      .where(eq(claimRequest.id, r.id));
  }
  for (const r of await db.select().from(loginToken)) {
    await db.update(loginToken).set({ expiresAt: shift(r.expiresAt) }).where(eq(loginToken.tokenHash, r.tokenHash));
  }
  for (const r of await db.select().from(session)) {
    await db.update(session).set({ expiresAt: shift(r.expiresAt) }).where(eq(session.idHash, r.idHash));
  }
}

describe("claim with the listed email", () => {
  it("claims the company with the right code and logs the user in", async () => {
    expect(await ask()).toBe("REDIRECT /noua/acme");
    expect(mocks.mail).toMatchObject([{ to: "Info@acme.example", tag: "claim-code" }]);
    expect(await page("acme")).toContain("in•••@acme.example");

    expect(await confirm(codeFrom())).toBe("REDIRECT /minu/acme");
    expect(await companyRow("acme")).toMatchObject({ status: "claimed", dataSource: "company" });
    const [user] = await db.select().from(accountUser);
    expect(user.email).toBe("info@acme.example");
    expect(await links()).toMatchObject([
      { companyId: "acme", userId: user.id, termsVersion: TERMS_VERSION, termsAcceptedAt: expect.any(String) },
    ]);
    expect(await db.select().from(outreach)).toMatchObject([{ companyId: "acme", status: "claimed" }]);
    expect(await findSession(db, mocks.cookies.get(SESSION_COOKIE)!, new Date())).toEqual({
      id: user.id,
      email: user.email,
    });
    expect(mocks.revalidateTag).toHaveBeenCalledExactlyOnceWith("directory", { expire: 0 });
  });

  it("stores neither the code nor the session token", async () => {
    await ask();
    const code = codeFrom();
    expect(JSON.stringify(await db.select().from(claimRequest))).not.toContain(`"${code}"`);
    await confirm(code);
    const [stored] = await db.select().from(session);
    expect(stored.idHash).not.toBe(mocks.cookies.get(SESSION_COOKIE));
  });

  it("needs the terms and passes the robot check and rate limit first", async () => {
    expect(await sendClaimCode({}, form({ slug: "acme" }))).toHaveProperty("errors.terms");
    mocks.robot = true;
    expect(await ask()).toEqual({ error: expect.stringContaining("Robotikontroll") });
    mocks.robot = false;
    for (let i = 0; i < 4; i++) await ask("nomail");
    expect(await ask()).toEqual({ error: expect.stringContaining("Liiga palju") });
    expect(mocks.mail).toEqual([]);
  });

  it("accepts the code for 15 minutes", async () => {
    await ask();
    await age(14);
    expect(await confirm(codeFrom())).toBe("REDIRECT /minu/acme");
  });

  it("refuses an older code", async () => {
    await ask();
    await age(16);
    expect(await confirm(codeFrom())).toEqual({ error: expect.stringContaining("ei kehti enam") });
    expect((await companyRow("acme")).status).toBe("unclaimed");
  });

  it("refuses even the right code after five wrong ones", async () => {
    await ask();
    const code = codeFrom();
    for (let i = 0; i < 4; i++) expect(await confirm(wrong(code))).toEqual({ error: "Vale kood." });
    expect(await confirm(wrong(code))).toEqual({ error: expect.stringContaining("ei kehti enam") });
    expect(await confirm(code)).toEqual({ error: expect.stringContaining("ei kehti enam") });
    expect(await links()).toEqual([]);
  });

  it("is tied to the browser that asked", async () => {
    await ask();
    const code = codeFrom();
    mocks.cookies.clear();
    expect(await confirm(code)).toHaveProperty("error");
    mocks.cookies.set("__Host-claim", "someone-else");
    expect(await confirm(code)).toHaveProperty("error");
    expect(await links()).toEqual([]);
  });

  it("sends at most three codes a day for a company", async () => {
    for (let i = 0; i < 3; i++) expect(await ask()).toBe("REDIRECT /noua/acme");
    mocks.ip += 100;
    expect(await ask()).toEqual({ error: expect.stringContaining("kolm koodi") });
    expect(mocks.mail).toHaveLength(3);
    await age(24 * 60 + 1);
    expect(await ask()).toBe("REDIRECT /noua/acme");
  });

  it.each(["taken", "hidden", "removed", "nomail", "unknown"])("sends no code for %s", async (slug) => {
    expect(await ask(slug)).toHaveProperty("error");
    expect(mocks.mail).toEqual([]);
    expect(await db.select().from(claimRequest)).toEqual([]);
  });

  it("offers login and contact for a claimed company and finds no hidden or removed one", async () => {
    const claimed = await page("taken");
    expect(claimed).toContain('href="/sisene"');
    expect(claimed).toContain("mailto:info@tubdays.com");
    expect(claimed).not.toContain("<form");
    for (const slug of ["hidden", "removed", "unknown"]) await expect(page(slug)).rejects.toThrow("NOT_FOUND");
  });

  it("offers only the manual request when there is no listed email", async () => {
    const html = await page("nomail");
    expect(html).toContain('name="name"');
    expect(html).not.toContain('name="terms"');
  });

  it("never writes to a company outside production", async () => {
    mocks.recipient = () => null;
    expect(await ask()).toBe("REDIRECT /noua/acme");
    expect(mocks.mail).toEqual([]);
  });
});

const manual = () =>
  sendManualClaim({}, form({ slug: "acme", name: "Mari Tamm", phone: "+372 5555 0000", email: "mari@example.com" }));
const requestId = async () => (await db.select().from(claimRequest))[0].id;

describe("manual claim and the admin queue", () => {
  it("stores a request that changes nothing until the admin acts", async () => {
    expect(await manual()).toHaveProperty("notice");
    expect(await db.select().from(claimRequest)).toMatchObject([
      { kind: "manual", status: "pending", name: "Mari Tamm" },
    ]);
    expect((await companyRow("acme")).status).toBe("unclaimed");
  });

  it("wants a name and a way to answer", async () => {
    expect(await sendManualClaim({}, form({ slug: "acme", name: "Mari" }))).toHaveProperty("errors.phone");
    expect(await sendManualClaim({}, form({ slug: "acme", email: "mari@example.com" }))).toHaveProperty("errors.name");
    expect(await db.select().from(claimRequest)).toEqual([]);
  });

  const submissions: Record<keyof typeof adminActions, (id: string) => FormData> = {
    approveRequest: (id) => form({ id, email: "Mari@example.com" }),
    rejectClaimRequest: (id) => form({ id }),
    carryOutRemoval: (id) => form({ id, confirm: "on" }),
    removeAccess: () => form({ companyId: "taken", userId: "u1", confirm: "on" }),
  };

  it("has a submission for every admin action", () => {
    expect(Object.keys(adminActions).sort()).toEqual(Object.keys(submissions).sort());
  });

  it.each(Object.keys(submissions) as (keyof typeof adminActions)[])("%s is the admin's alone", async (name) => {
    await db.insert(accountUser).values({ id: "u1", email: "u1@example.com", createdAt: "2027-01-01" });
    await db.insert(companyUser).values({ companyId: "taken", userId: "u1", createdAt: "2027-01-01" });
    await manual();
    const id = await requestId();
    const snapshot = async () => [await db.select().from(company), await db.select().from(claimRequest), await links()];
    const before = await snapshot();
    for (const token of [null, "forged.token.value"]) {
      mocks.admin = token;
      await expect(adminActions[name]({}, submissions[name](id))).rejects.toThrow("NOT_FOUND");
    }
    expect(await snapshot()).toEqual(before);
  });

  it("links the user, claims the company and emails a login link on approval", async () => {
    await manual();
    mocks.admin = "good";
    expect(await adminActions.approveRequest({}, submissions.approveRequest(await requestId()))).toEqual({
      saved: true,
    });
    expect(await companyRow("acme")).toMatchObject({ status: "claimed", dataSource: "company" });
    // The terms wait for the first login.
    expect(await links()).toMatchObject([{ companyId: "acme", termsVersion: null, termsAcceptedAt: null }]);
    expect(mocks.mail).toMatchObject([{ to: "mari@example.com", tag: "login-link" }]);
    expect(mocks.mail[0].text).toContain("http://portal.test/sisene/kinnita?token=");
  });

  it("changes nothing about the company on rejection", async () => {
    await manual();
    const before = await companyRow("acme");
    mocks.admin = "good";
    expect(await adminActions.rejectClaimRequest({}, form({ id: await requestId() }))).toEqual({ saved: true });
    expect(await companyRow("acme")).toEqual(before);
    expect(await links()).toEqual([]);
    expect(mocks.mail).toEqual([]);
    expect(await db.select().from(claimRequest)).toMatchObject([{ status: "rejected" }]);
  });

  it("does not approve a company claimed in the meantime", async () => {
    await manual();
    const id = await requestId();
    await ask();
    await confirm(codeFrom());
    mocks.admin = "good";
    expect(await adminActions.approveRequest({}, submissions.approveRequest(id))).toHaveProperty("errors.form");
    expect(await links()).toHaveLength(1);
    // The refused address is not kept.
    expect(await db.select().from(accountUser)).toMatchObject([{ email: "info@acme.example" }]);
  });

  it("ends access at once when the only link is removed", async () => {
    await ask();
    await confirm(codeFrom());
    const [{ userId }] = await links();
    const cookie = mocks.cookies.get(SESSION_COOKIE)!;

    mocks.admin = "good";
    expect(await adminActions.removeAccess({}, form({ companyId: "acme", userId, confirm: "on" }))).toEqual({
      saved: true,
    });
    expect(await companyRow("acme")).toMatchObject({ status: "unclaimed", dataSource: "public" });
    expect(await findSession(db, cookie, new Date())).toBeNull();
    await expect(requireUser()).rejects.toThrow("REDIRECT /sisene");
  });
});

describe("login by emailed link", () => {
  beforeEach(async () => {
    await db.insert(accountUser).values({ id: "u1", email: "mari@example.com", createdAt: "2027-01-01" });
  });

  async function login(email: string) {
    const state = await requestLogin({}, form({ email }));
    await Promise.all(mocks.pending);
    return state;
  }
  const token = () => /token=([\w-]+)/.exec(mocks.mail.at(-1)!.text)![1];
  const click = (value: string) => run(confirmLogin(form({ token: value })));

  it("answers the same for an unknown address and sends nothing", async () => {
    const known = await login(" Mari@example.com ");
    expect(mocks.mail).toHaveLength(1);
    mocks.mail.length = 0;
    expect(await login("keegi@example.com")).toEqual(known);
    expect(mocks.mail).toEqual([]);
    expect(await db.select().from(accountUser)).toHaveLength(1);
  });

  it("refuses a robot", async () => {
    mocks.robot = true;
    expect(await login("mari@example.com")).toHaveProperty("error");
    expect(mocks.mail).toEqual([]);
  });

  it("stays usable after a mail scanner's GET and works once", async () => {
    await login("mari@example.com");
    renderToStaticMarkup(await ConfirmLoginPage({ searchParams: Promise.resolve({ token: token() }) }));
    expect(await db.select().from(session)).toEqual([]);

    expect(await click(token())).toBe("REDIRECT /minu");
    expect(await db.select().from(session)).toHaveLength(1);
    expect(await click(token())).toBe("REDIRECT /sisene?link=expired");
    expect(await db.select().from(session)).toHaveLength(1);
  });

  it("refuses an expired link", async () => {
    await login("mari@example.com");
    await age(16);
    expect(await click(token())).toBe("REDIRECT /sisene?link=expired");
    expect(await db.select().from(session)).toEqual([]);
  });

  it("refuses the old cookie after logout", async () => {
    await login("mari@example.com");
    await click(token());
    const cookie = mocks.cookies.get(SESSION_COOKIE)!;
    expect(await run(logout())).toBe("REDIRECT /sisene");
    mocks.cookies.set(SESSION_COOKIE, cookie);
    await expect(requireUser()).rejects.toThrow("REDIRECT /sisene");
  });

  it("sends a user with a session older than 30 days to log in, and the daily job deletes it", async () => {
    mocks.cookies.set(SESSION_COOKIE, await createSession(db, "u1", new Date()));
    await age(30 * 24 * 60 - 1);
    await expect(requireUser()).resolves.toMatchObject({ id: "u1" });
    await age(2);
    await expect(requireUser()).rejects.toThrow("REDIRECT /sisene");
    await cleanupAccounts(db, new Date());
    expect(await db.select().from(session)).toEqual([]);
  });

  it("shows each user only their own companies", async () => {
    await db.insert(accountUser).values({ id: "u2", email: "u2@example.com", createdAt: "2027-01-01" });
    await db.insert(companyUser).values([
      { companyId: "acme", userId: "u1", createdAt: "2027-01-01" },
      { companyId: "taken", userId: "u2", createdAt: "2027-01-01" },
    ]);
    const home = async (userId: string) => {
      mocks.cookies.set(SESSION_COOKIE, await createSession(db, userId, new Date()));
      return renderToStaticMarkup(await MyCompaniesPage());
    };
    const first = await home("u1");
    expect(first).toContain('href="/minu/acme"');
    expect(first).not.toContain("/minu/taken");
    const second = await home("u2");
    expect(second).toContain('href="/minu/taken"');
    expect(second).not.toContain("/minu/acme");
  });
});

describe("the daily cleanup", () => {
  it("deletes what has expired and keeps what still counts", async () => {
    const now = new Date("2027-06-01T12:00:00.000Z");
    const at = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString();
    await db.insert(accountUser).values({ id: "u1", email: "u1@example.com", createdAt: at(-400) });
    await db.insert(loginToken).values([
      { tokenHash: "old", userId: "u1", expiresAt: at(-0.01), createdAt: at(-1) },
      { tokenHash: "live", userId: "u1", expiresAt: at(0.01), createdAt: at(0) },
    ]);
    const request = (id: string, extra: Partial<typeof claimRequest.$inferInsert>) => ({
      id,
      companyId: "acme",
      kind: "manual" as const,
      createdAt: at(-400),
      ...extra,
    });
    await db.insert(claimRequest).values([
      request("code-old", { kind: "code", createdAt: at(-2) }),
      request("code-today", { kind: "code", createdAt: at(-0.5) }),
      request("waiting", {}),
      request("decided-old", { status: "rejected", decidedAt: at(-366) }),
      request("decided-recent", { status: "approved", decidedAt: at(-30) }),
    ]);

    await cleanupAccounts(db, now);
    expect((await db.select().from(loginToken)).map((r) => r.tokenHash)).toEqual(["live"]);
    expect((await db.select().from(claimRequest)).map((r) => r.id).sort()).toEqual([
      "code-today",
      "decided-recent",
      "waiting",
    ]);
  });
});

it("points the company page at claiming or at login", async () => {
  expect(renderToStaticMarkup(await ClaimLink({ slug: "acme" }))).toContain('href="/noua/acme"');
  const claimed = renderToStaticMarkup(await ClaimLink({ slug: "taken" }));
  expect(claimed).toContain('href="/sisene"');
  expect(claimed).not.toContain("/noua/");
});

it("is wired to the bindings it needs", () => {
  expect(env.AUTH_RATE_LIMIT).toBeDefined();
});
