/** Scenarios of the company-outreach spec. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sendInvitationAction } from "@/app/admin/outreach/actions";
import InvitationPage from "@/app/admin/outreach/[id]/page";
import OutreachPage from "@/app/admin/outreach/page";
import { confirmOff } from "@/app/loobu/actions";
import OffPage, { metadata as offMetadata } from "@/app/loobu/page";
import { company, outreach } from "@/lib/db/schema";
import { findInquiryCompany } from "@/lib/inquiry/company";
import { offPath } from "@/lib/outreach/links";
import { db, form, migrate, reset, row } from "./admin-helpers";

const KEY = "test-link-key";

const mocks = vi.hoisted(() => ({
  token: null as string | null,
  mail: [] as { to: string; from: string; replyTo: string; subject: string; text: string; tag: string }[],
  fail: false,
  recipient: (address: string): string | null => address,
}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ host: "portal.test", ...(mocks.token && { "cf-access-jwt-assertion": mocks.token }) }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/email", () => ({
  sendEmail: async (input: (typeof mocks.mail)[number]) => {
    if (mocks.fail) throw new Error("E_REJECTED info@acme.example");
    mocks.mail.push(input);
  },
}));
vi.mock("@/lib/email/recipient", () => ({ deliveryAddress: (_env: unknown, to: string) => mocks.recipient(to) }));
// "good" stands for a token that Access signed; anything else goes to the real check.
vi.mock("@/lib/access", async (original) => {
  const real = await original<typeof import("@/lib/access")>();
  return {
    verifyAccessJwt: async (...[token, config]: Parameters<typeof real.verifyAccessJwt>) =>
      token === "good" ? { email: "owner@example.com" } : real.verifyAccessJwt(token, config),
  };
});

beforeAll(async () => {
  await migrate();
  Object.assign(env, { LINK_KEY: KEY });
});
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-05-31T09:00:00Z"));
  await reset();
  // One at a time: together they are more values than D1 binds in one statement.
  for (const values of [
    row("acme", { name: "Acme", type: "OU", email: "info@acme.example" }),
    row("mystery", { name: "Mystery", email: "info@mystery.example" }),
    row("solo", { name: "Solo", type: "FIE", email: "solo@solo.example" }),
    row("taken", { type: "OU", email: "info@taken.example", status: "claimed" }),
    row("hidden", { type: "OU", email: "info@hidden.example", status: "hidden" }),
    row("nomail", { type: "OU" }),
    row("objected", { type: "OU", email: "info@objected.example" }),
    row("recent", { type: "OU", email: "info@recent.example" }),
    row("old", { name: "Vana", type: "OU", email: "info@old.example" }),
  ]) {
    await db.insert(company).values(values);
  }
  await db.insert(outreach).values([
    { companyId: "objected", doNotContact: true },
    { companyId: "recent", status: "called", lastContactAt: "2027-05-20" },
    { companyId: "old", status: "emailed", lastContactAt: "2027-03-01", notes: "Helista" },
  ]);
  mocks.token = "good";
  mocks.mail.length = 0;
  mocks.fail = false;
  mocks.recipient = (address) => address;
});
afterEach(() => vi.useRealTimers());

const log = async (id: string) => (await db.select().from(outreach).where(eq(outreach.companyId, id)))[0];
const logs = () => db.select().from(outreach).orderBy(outreach.companyId);

/** The action as the form posts it; a success redirects, which the mock does by throwing. */
async function send(id: string, extra: Record<string, string> = {}) {
  try {
    return await sendInvitationAction({}, form({ id, personal: "Kirjutan teile.", ...extra }));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT ")) return error.message;
    throw error;
  }
}

async function preview(id: string): Promise<string> {
  const params = Promise.resolve({ id });
  const Invitation = InvitationPage({ params }).props.children.type as (props: unknown) => Promise<React.ReactElement>;
  const page = (await Invitation({ params })) as React.ReactElement<{ children: React.ReactElement[] }>;
  const [back, heading, body] = page.props.children;
  // The preview is a server component of its own.
  const shown =
    typeof body.type === "function"
      ? await (body.type as (props: unknown) => Promise<React.ReactElement>)(body.props)
      : body;
  return [back, heading, shown].map((part) => renderToStaticMarkup(part)).join("");
}

describe("sending", () => {
  it("sends one email from the outreach address and logs it", async () => {
    expect(await send("acme")).toBe("REDIRECT /admin/outreach?saadetud=acme");
    expect(mocks.mail).toMatchObject([
      {
        to: "info@acme.example",
        from: env.OUTREACH_FROM,
        replyTo: "info@tubdays.com",
        tag: "outreach-invitation",
      },
    ]);
    const [{ text }] = mocks.mail;
    expect(text).toContain("Kirjutan teile.");
    expect(text).toContain("http://portal.test/rendifirma/acme");
    expect(text).toContain("http://portal.test/noua/acme");
    expect(text).toContain(`http://portal.test${await offPath(KEY, { kind: "optOut", companyId: "acme" })}`);
    expect(await log("acme")).toMatchObject({ status: "emailed", lastContactAt: "2027-05-31", channel: "email" });
  });

  it("writes again to a company contacted long ago", async () => {
    expect(await send("old")).toMatch(/^REDIRECT/);
    expect(await log("old")).toMatchObject({ lastContactAt: "2027-05-31", notes: "Helista" });
  });

  it.each(["acme", "old"])("leaves the log of %s as it was when the send fails", async (id) => {
    const before = await log(id);
    mocks.fail = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await send(id)).toEqual({ errors: { form: "Kirja ei õnnestunud saata. Olek jäi muutmata." } });
    expect(await log(id)).toEqual(
      before ?? {
        companyId: id,
        status: "not_contacted",
        lastContactAt: null,
        channel: null,
        notes: null,
        doNotContact: false,
      },
    );
    expect(String(error.mock.calls)).not.toContain("@");
    error.mockRestore();
  });

  it.each([null, "forged.token.value"])("sends nothing with the token %j", async (token) => {
    mocks.token = token;
    const before = await logs();
    await expect(send("acme")).rejects.toThrow("NOT_FOUND");
    await expect(preview("acme")).rejects.toThrow("NOT_FOUND");
    expect(mocks.mail).toEqual([]);
    expect(await logs()).toEqual(before);
  });

  it("sends nothing and logs nothing without a test recipient outside production", async () => {
    mocks.recipient = () => null;
    const before = await logs();
    expect(await send("acme")).toHaveProperty("errors.form");
    expect(mocks.mail).toEqual([]);
    expect(await logs()).toEqual(before);
  });

  it("sends nothing without a link key", async () => {
    Object.assign(env, { LINK_KEY: "" });
    expect(await send("acme")).toHaveProperty("errors.form");
    expect(await preview("acme")).not.toContain("<form");
    expect(mocks.mail).toEqual([]);
    Object.assign(env, { LINK_KEY: KEY });
  });

  it("refuses an empty or too long personal part", async () => {
    for (const personal of ["  ", "a".repeat(2001)]) {
      expect(await send("acme", { personal })).toHaveProperty("errors.form");
    }
    expect(mocks.mail).toEqual([]);
  });
});

describe("eligibility", () => {
  it.each(["solo", "taken", "hidden", "nomail", "objected", "recent"])(
    "refuses a direct request for %s and offers no send button",
    async (id) => {
      const before = await logs();
      expect(await send(id, { notSoleTrader: "on" })).toHaveProperty("errors.form");
      expect(await preview(id)).not.toContain("<form");
      expect(mocks.mail).toEqual([]);
      expect(await logs()).toEqual(before);
    },
  );

  it("needs a confirmation for an unknown type, and logs it", async () => {
    expect(await send("mystery")).toEqual({ errors: { form: "Kinnita, et tegu ei ole FIE-ga." } });
    expect(mocks.mail).toEqual([]);
    expect(await log("mystery")).toBeUndefined();
    expect(await preview("mystery")).toContain('name="notSoleTrader"');

    expect(await send("mystery", { notSoleTrader: "on" })).toMatch(/^REDIRECT/);
    expect((await log("mystery")).notes).toBe("2027-05-31: kinnitatud, et tegu ei ole FIE-ga.");
  });

  it("sends one email when send is pressed twice", async () => {
    const results = await Promise.all([send("acme"), send("acme")]);
    expect(mocks.mail).toHaveLength(1);
    expect(results.filter((result) => typeof result === "string")).toHaveLength(1);
    expect(await send("acme")).toHaveProperty("errors.form");
    expect(mocks.mail).toHaveLength(1);
  });
});

describe("the admin's pages", () => {
  it("previews the whole email", async () => {
    const html = await preview("acme");
    for (const text of ["info@acme.example", env.OUTREACH_FROM, "/noua/acme", "/loobu?firma=acme", "<textarea"]) {
      expect(html).toContain(text);
    }
    expect(mocks.mail).toEqual([]);
  });

  it("lists who can be written to, first time and again", async () => {
    const List = OutreachPage({ searchParams: Promise.resolve({}) }).props.children.type;
    const html = renderToStaticMarkup(await List({ searchParams: Promise.resolve({ saadetud: "acme" }) }));
    expect(html).toContain("Kiri saadetud: Acme.");
    expect(html).toContain('href="/admin/outreach/acme"');
    expect(html).toContain('href="/admin/outreach/old"');
    for (const id of ["solo", "nomail", "objected", "recent", "taken"]) {
      expect(html).not.toContain(`href="/admin/outreach/${id}"`);
    }
  });
});

describe("opting out", () => {
  const linkParams = async (companyId = "acme") =>
    Object.fromEntries(new URL(await offPath(KEY, { kind: "optOut", companyId }), "http://x").searchParams);
  const page = async (params: Record<string, string>) =>
    renderToStaticMarkup(await OffPage({ searchParams: Promise.resolve(params) }));
  const confirm = async (params: Record<string, string>) => {
    await expect(confirmOff(form(params))).rejects.toThrow(/^REDIRECT \/loobu\?firma=/);
  };

  // No Access token and no session: anyone with the link.
  beforeEach(() => {
    mocks.token = null;
  });

  it("changes nothing when the link is only fetched", async () => {
    const before = await logs();
    const html = await page(await linkParams());
    expect(html).toContain("Acme");
    expect(html).toContain("päringuvorm");
    expect(html).toContain("mailto:info@tubdays.com");
    expect(html).toContain("<form");
    expect(await logs()).toEqual(before);
  });

  it("marks the company do-not-contact after the button, which also removes the inquiry form", async () => {
    expect(await findInquiryCompany(db, "acme")).not.toBeNull();
    const params = await linkParams();
    await confirm(params);
    expect(await log("acme")).toMatchObject({
      doNotContact: true,
      status: "not_contacted",
      notes: "2027-05-31: loobus kirjadest kirjas oleva lingi kaudu.",
    });
    expect(await findInquiryCompany(db, "acme")).toBeNull();

    // Pressing or opening it again changes nothing more.
    const after = await log("acme");
    await confirm(params);
    expect(await log("acme")).toEqual(after);
    expect(await page(params)).not.toContain("<form");

    mocks.token = "good";
    expect(await send("acme")).toHaveProperty("errors.form");
    expect(mocks.mail).toEqual([]);
  });

  it("keeps earlier notes and the status", async () => {
    await confirm(await linkParams("old"));
    expect(await log("old")).toMatchObject({
      status: "emailed",
      doNotContact: true,
      notes: "Helista\n2027-05-31: loobus kirjadest kirjas oleva lingi kaudu.",
    });
  });

  it("answers not found to an altered link and to a company that is gone", async () => {
    const before = await logs();
    for (const params of [{ ...(await linkParams()), firma: "old" }, { firma: "acme" }, await linkParams("nobody")]) {
      await expect(page(params as Record<string, string>)).rejects.toThrow("NOT_FOUND");
      await expect(confirmOff(form(params as Record<string, string>))).rejects.toThrow("NOT_FOUND");
    }
    expect(await logs()).toEqual(before);
  });

  it("stays out of search engines and sends no referrer", () => {
    expect(offMetadata).toMatchObject({ robots: { index: false, follow: false }, referrer: "no-referrer" });
  });
});
