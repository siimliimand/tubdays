import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { removeInquiry } from "@/app/admin/inquiries/actions";
import InquiriesPage from "@/app/admin/inquiries/page";
import { company, inquiry, referralEvent } from "@/lib/db/schema";
import { db, form, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({ token: null as string | null, refresh: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(mocks.token ? { "cf-access-jwt-assertion": mocks.token } : {}),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
// "good" stands for a token that Access signed; anything else goes to the real check.
vi.mock("@/lib/access", async (original) => {
  const real = await original<typeof import("@/lib/access")>();
  return {
    verifyAccessJwt: async (...[token, config]: Parameters<typeof real.verifyAccessJwt>) =>
      token === "good" ? { email: "owner@example.com" } : real.verifyAccessJwt(token, config),
  };
});

const request = (id: string, createdAt: string, extra: Partial<typeof inquiry.$inferInsert> = {}) => ({
  id,
  companyId: "a",
  dateFrom: "2027-06-12",
  dateTo: "2027-06-13",
  place: "Tartu",
  name: `Customer ${id}`,
  email: `${id}@example.com`,
  status: "sent" as const,
  createdAt,
  ...extra,
});

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.insert(company).values(row("a", { name: "Acme" }));
  await db
    .insert(inquiry)
    .values([
      request("old", "2027-05-01T10:00:00.000Z", { status: "failed" }),
      request("new", "2027-06-01T10:00:00.000Z", { phone: "+372 5000 0001", message: "Tere" }),
    ]);
  await db
    .insert(referralEvent)
    .values({ companyId: "a", type: "inquiry", page: "/", channel: "portal", createdAt: "2027-06-01T10:00:00.000Z" });
  mocks.token = null;
  mocks.refresh.mockClear();
});

/** What the page's server component renders inside its Suspense boundary. */
async function page(): Promise<string> {
  const Inquiries = InquiriesPage().props.children.type as () => Promise<React.ReactElement>;
  return renderToStaticMarkup(await Inquiries());
}
const ids = async () => (await db.select({ id: inquiry.id }).from(inquiry)).map((r) => r.id).sort();

describe.each([null, "forged.token.value"])("with the token %j", (token) => {
  beforeEach(() => {
    mocks.token = token;
  });

  it("does not show the page", async () => {
    await expect(page()).rejects.toThrow("NOT_FOUND");
  });

  it("does not delete", async () => {
    await expect(removeInquiry(form({ id: "old" }))).rejects.toThrow("NOT_FOUND");
    expect(await ids()).toEqual(["new", "old"]);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("for the admin", () => {
  beforeEach(() => {
    mocks.token = "good";
  });

  it("lists newest first with company, dates, status and contacts", async () => {
    const html = await page();
    expect(html.indexOf("Customer new")).toBeLessThan(html.indexOf("Customer old"));
    for (const text of ["Acme", "12.06.2027 – 13.06.2027", "new@example.com", "+372 5000 0001", "Tere", "Tartu"]) {
      expect(html).toContain(text);
    }
    expect(html).toContain("Saatmine ebaõnnestus");
  });

  it("deletes one inquiry and leaves the referral event", async () => {
    await removeInquiry(form({ id: "old" }));
    expect(await ids()).toEqual(["new"]);
    expect(await db.select().from(referralEvent)).toHaveLength(1);
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });
});
