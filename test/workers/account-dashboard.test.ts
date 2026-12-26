/** Scenarios of the company-dashboard spec. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/minu/actions";
import DashboardPage, { metadata as dashboardMetadata } from "@/app/minu/[slug]/page";
import { metadata as minuMetadata } from "@/app/minu/layout";
import { metadata as claimMetadata } from "@/app/noua/layout";
import { metadata as loginMetadata } from "@/app/sisene/layout";
import { PriceText } from "@/components/company/PriceText";
import { claimQueue } from "@/lib/account/claim";
import { SESSION_COOKIE } from "@/lib/account/session";
import { companySource } from "@/lib/account/source";
import { companyStats } from "@/lib/account/stats";
import { TERMS_VERSION } from "@/lib/account/terms";
import { createSession } from "@/lib/account/users";
import { getCompanyDetail } from "@/lib/admin/queries";
import { d1Runner } from "@/lib/admin/runner";
import { runImport } from "@/lib/db/import/run";
import { csv } from "@/lib/db/import/test-csv";
import {
  accountUser,
  claimRequest,
  company,
  companyAudit,
  companyUser,
  product,
  publicPrice,
  referralEvent,
  serviceArea,
} from "@/lib/db/schema";
import { readCompanies } from "@/lib/directory/read";
import { priceFor } from "@/lib/directory/price";
import { findPublicCompany } from "@/lib/referral/company";
import { localDate } from "@/lib/pricing";
import { db, form, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  mail: [] as { to: string; subject: string; text: string; tag: string }[],
  revalidateTag: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (mocks.cookies.has(name) ? { name, value: mocks.cookies.get(name)! } : undefined),
    set: (name: string, value: string) => mocks.cookies.set(name, value),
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
vi.mock("@/lib/email", () => ({ sendEmail: async (input: (typeof mocks.mail)[number]) => void mocks.mail.push(input) }));
vi.mock("@/lib/email/recipient", () => ({ deliveryAddress: (_env: unknown, to: string) => to }));

beforeAll(migrate);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-04-10T09:00:00Z"));
  await reset();
  await db.delete(accountUser);
  await db.insert(company).values([
    row("acme", { name: "Acme", status: "claimed", dataSource: "company", email: "vana@acme.example" }),
    row("other", { name: "Other", status: "claimed", dataSource: "company" }),
  ]);
  await db.insert(accountUser).values({ id: "u1", email: "mari@example.com", createdAt: "2027-01-01" });
  await db.insert(companyUser).values({
    companyId: "acme",
    userId: "u1",
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: "2027-01-01",
    createdAt: "2027-01-01",
  });
  mocks.cookies.clear();
  mocks.cookies.set(SESSION_COOKIE, await createSession(db, "u1", new Date()));
  mocks.mail.length = 0;
  mocks.revalidateTag.mockClear();
});
afterEach(() => vi.useRealTimers());

const detail = async (id = "acme") => (await getCompanyDetail(db, id))!;
const snapshot = async () => ({
  acme: await detail(),
  other: await detail("other"),
  requests: await db.select().from(claimRequest),
  audit: await db.select().from(companyAudit),
  links: await db.select().from(companyUser),
});

/** An offer with one wood tub at 80 €, as the dashboard form submits it. */
const offer = (slug: string, extra: Record<string, string> = {}) =>
  form({
    slug,
    products: "1",
    "product.0.type": "wood_tub",
    "product.0.name": "Tünn",
    "product.0.price": "80",
    "product.0.active": "on",
    radiusKm: "40",
    ...extra,
  });

const submissions = (slug: string): Record<Exclude<keyof typeof actions, "logout">, FormData> => ({
  acceptCompanyTerms: form({ slug, accept: "on" }),
  saveCompanyContacts: form({ slug, description: "Uus", email: "uus@acme.example" }),
  saveCompanyPrices: offer(slug),
  confirmCompanyPrices: form({ slug }),
  hideCompanyPrices: form({ slug }),
  askRemoval: form({ slug, confirm: "on" }),
});

/** Saving redirects for some actions; the mock does that by throwing. */
async function send(name: keyof ReturnType<typeof submissions>, data = submissions("acme")[name]) {
  try {
    return await actions[name]({}, data);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT ")) return error.message;
    throw error;
  }
}

describe("access only to one's own company", () => {
  const names = Object.keys(submissions("acme")) as (keyof ReturnType<typeof submissions>)[];

  it("has a submission for every action", () => {
    expect([...names, "logout"].sort()).toEqual(Object.keys(actions).sort());
  });

  it.each(names)("%s refuses another company", async (name) => {
    const before = await snapshot();
    await expect(send(name, submissions("other")[name])).rejects.toThrow("NOT_FOUND");
    expect(await snapshot()).toEqual(before);
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });

  it.each(names)("%s refuses a visitor who is not logged in", async (name) => {
    mocks.cookies.clear();
    const before = await snapshot();
    expect(await send(name)).toBe("REDIRECT /sisene");
    expect(await snapshot()).toEqual(before);
  });

  it.each(["hidden", "removed"] as const)("changes nothing on a %s company and says so", async (status) => {
    await db.update(company).set({ status }).where(eq(company.id, "acme"));
    const before = await snapshot();
    for (const name of names) expect(await send(name)).toHaveProperty("errors.form");
    expect(await snapshot()).toEqual(before);
    const html = renderToStaticMarkup(await DashboardPage({ params: Promise.resolve({ slug: "acme" }) }));
    expect(html).toContain("peidetud või eemaldatud");
    expect(html).not.toContain("<form");
  });

  it("edits nothing before the terms are accepted", async () => {
    await db.update(companyUser).set({ termsVersion: null, termsAcceptedAt: null });
    const before = await snapshot();
    const edits = ["saveCompanyContacts", "saveCompanyPrices", "confirmCompanyPrices", "hideCompanyPrices"] as const;
    for (const name of edits) expect(await send(name)).toHaveProperty("errors.form");
    expect(await snapshot()).toEqual(before);

    expect(await send("acceptCompanyTerms")).toBe("REDIRECT /minu/acme");
    expect((await db.select().from(companyUser))[0]).toMatchObject({ termsVersion: TERMS_VERSION });
    expect(await send("saveCompanyContacts")).toEqual({ saved: true });
  });
});

describe("editing the page", () => {
  it("shows new contacts at once, records the old ones and leaves the login address alone", async () => {
    expect(await send("saveCompanyContacts")).toEqual({ saved: true });
    expect(mocks.revalidateTag).toHaveBeenCalledExactlyOnceWith("directory", { expire: 0 });
    expect((await readCompanies(db)).find((c) => c.slug === "acme")).toMatchObject({ description: "Uus" });
    // Where the email link and later inquiries go.
    expect(await findPublicCompany("acme")).toMatchObject({ email: "uus@acme.example" });
    expect((await db.select().from(accountUser))[0].email).toBe("mari@example.com");
    expect(await db.select().from(companyAudit)).toMatchObject([
      { userId: "u1", action: "details", previous: { email: "vana@acme.example", description: null } },
    ]);
  });

  it("ignores status, slug and coordinates in the request", async () => {
    const before = (await detail()).company;
    const extra = { status: "removed", newSlug: "x", lat: "59", lng: "24", name: "Muu", dataSource: "public" };
    await send("saveCompanyContacts", form({ slug: "acme", ...extra }));
    const { status, slug, lat, lng, name, dataSource } = (await detail()).company;
    expect({ status, slug, lat, lng, name, dataSource }).toEqual({
      status: before.status,
      slug: before.slug,
      lat: before.lat,
      lng: before.lng,
      name: before.name,
      dataSource: "company",
    });
  });

  it("applies the admin's validation rules", async () => {
    expect(await send("saveCompanyContacts", form({ slug: "acme", email: "pole" }))).toHaveProperty("errors.email");
    expect(await send("saveCompanyPrices", offer("acme", { "product.0.price": "-1" }))).toHaveProperty(
      "errors.product\\.0\\.price",
    );
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });

  it("refuses a product of another company", async () => {
    await db.insert(product).values({ id: "theirs", companyId: "other", type: "sauna", name: "Saun" });
    const result = await send("saveCompanyPrices", offer("acme", { "product.0.id": "theirs" }));
    expect(result).toHaveProperty("errors.form");
    expect((await detail("other")).products).toMatchObject([{ name: "Saun", type: "sauna" }]);
  });

  it("saves products, area and delivery", async () => {
    const extra = { "delivery.type": "fixed", "delivery.amount": "15", county: "EE-79" };
    expect(await send("saveCompanyPrices", offer("acme", extra))).toEqual({ saved: true });
    const saved = await detail();
    expect(saved.products).toMatchObject([{ type: "wood_tub", name: "Tünn", active: true }]);
    expect(saved.areas.map((a) => a.type).sort()).toEqual(["county", "radius"]);
    expect(saved.delivery).toMatchObject({ type: "fixed", params: { amount: 1500 } });
  });

  it("is not overwritten by a later import", async () => {
    await db.update(company).set({ name: "Acme Tünnirent", registryCode: "12345678" }).where(eq(company.id, "acme"));
    await send("saveCompanyContacts");
    await send("saveCompanyPrices");
    const before = await detail();
    await runImport(
      csv({
        name: "Acme Tünnirent",
        registry_code: "12345678",
        email: "import@acme.example",
        description: "Imporditud",
        price_wood_tub: "10",
        price_source_url: "https://example.com/hinnad",
        products: "wood_tub:6",
      }),
      d1Runner(env.DB),
    );
    expect(await detail()).toEqual(before);
    expect(await db.select().from(company)).toHaveLength(2);
  });
});

describe("company-supplied prices", () => {
  const shown = async () => {
    const found = (await readCompanies(db)).find((c) => c.slug === "acme")!;
    return priceFor(found, localDate("2027-04-10"));
  };

  it("are shown as the company's, with today's date in Tallinn and no total", async () => {
    // Already the 11th in Tallinn.
    vi.setSystemTime(new Date("2027-04-10T22:30:00Z"));
    await send("saveCompanyPrices");
    expect((await detail()).prices).toMatchObject([
      { amount: 8000, sourceUrl: companySource("acme"), checkedAt: "2027-04-11" },
    ]);

    vi.setSystemTime(new Date("2027-04-10T09:00:00Z"));
    await db.update(publicPrice).set({ checkedAt: "2027-04-10" });
    const html = renderToStaticMarkup(PriceText({ price: await shown() }));
    expect(html).toContain("alates 80\u00a0€");
    expect(html).toContain("Ettevõtte esitatud, 10.04.2027");
    expect(html).not.toContain("Allikas");
  });

  it("become checked today when confirmed", async () => {
    await db.insert(publicPrice).values({
      companyId: "acme",
      amount: 9000,
      sourceUrl: "https://acme.example/hinnad",
      checkedAt: "2026-12-01",
    });
    await db.update(company).set({ priceStatus: "public_from" }).where(eq(company.id, "acme"));
    expect(await send("confirmCompanyPrices")).toEqual({ saved: true });
    expect((await detail()).prices).toMatchObject([{ checkedAt: "2027-04-10", sourceUrl: companySource("acme") }]);
    expect((await db.select().from(companyAudit)).map((a) => a.action)).toEqual(["confirm_prices"]);
  });

  it("leave the page asking for the price when all are hidden", async () => {
    await send("saveCompanyPrices");
    expect(await shown()).toMatchObject({ kind: "from" });
    expect(await send("hideCompanyPrices")).toEqual({ saved: true });
    expect((await detail()).company.priceStatus).toBe("none");
    expect(renderToStaticMarkup(PriceText({ price: await shown() }))).toContain("Hind küsi ettevõttelt");
  });
});

describe("removal request", () => {
  it("queues the request, tells the admin and leaves the page public", async () => {
    expect(await send("askRemoval", form({ slug: "acme" }))).toHaveProperty("errors.confirm");
    expect(await send("askRemoval")).toBe("REDIRECT /minu/acme");
    expect(await send("askRemoval")).toBe("REDIRECT /minu/acme");

    expect((await claimQueue(db)).requests).toMatchObject([{ kind: "removal", companyName: "Acme" }]);
    expect(mocks.mail).toMatchObject([{ to: "info@tubdays.com", tag: "removal-request" }]);
    expect((await detail()).company.status).toBe("claimed");
    const html = renderToStaticMarkup(await DashboardPage({ params: Promise.resolve({ slug: "acme" }) }));
    expect(html).toContain("Leht jääb avalikuks");
  });
});

describe("statistics", () => {
  const at = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();
  const event = (companyId: string, type: "view" | "inquiry", daysAgo: number) => ({
    companyId,
    type,
    page: "/",
    channel: "portal" as const,
    createdAt: at(daysAgo),
  });

  it("counts only the company's own events, in three windows", async () => {
    await db.insert(referralEvent).values([
      event("acme", "view", 1),
      event("acme", "view", 20),
      event("acme", "view", 60),
      event("acme", "view", 100),
      event("acme", "inquiry", 2),
      event("other", "view", 1),
    ]);
    expect(await companyStats(db, "acme")).toEqual([
      { type: "view", counts: [1, 2, 3] },
      { type: "website_click", counts: [0, 0, 0] },
      { type: "phone_reveal", counts: [0, 0, 0] },
      { type: "email_click", counts: [0, 0, 0] },
      { type: "inquiry", counts: [1, 1, 1] },
    ]);
  });

  it("counts 0 without events", async () => {
    const stats = await companyStats(db, "acme");
    expect(stats.flatMap((s) => s.counts)).toEqual(Array(15).fill(0));
  });
});

it("renders the dashboard with what is missing and no other company", async () => {
  await db.insert(serviceArea).values({ companyId: "acme", type: "radius", radiusKm: 30 });
  const html = renderToStaticMarkup(await DashboardPage({ params: Promise.resolve({ slug: "acme" }) }));
  expect(html).toContain("2 / 8 osa täidetud");
  expect(html).toContain("kirjeldus");
  expect(html).not.toContain("Other");
});

it("keeps claim, login and dashboard pages out of search engines", () => {
  for (const metadata of [claimMetadata, loginMetadata, minuMetadata]) {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  }
  expect(dashboardMetadata.robots).toBeUndefined();
});
