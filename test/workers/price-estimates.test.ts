/** Scenarios of the price-estimates spec. All companies here are fictional. */
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { handleQuoteRequest, type QuoteBody } from "@/app/api/companies/[slug]/quote/handler";
import * as dashboard from "@/app/minu/actions";
import { saveCompanyRates } from "@/app/minu/[slug]/hinnad/actions";
import RatesPage from "@/app/minu/[slug]/hinnad/page";
import { SESSION_COOKIE } from "@/lib/account/session";
import { TERMS_VERSION } from "@/lib/account/terms";
import { createSession } from "@/lib/account/users";
import { getCompanyDetail } from "@/lib/admin/queries";
import {
  accountUser,
  company,
  companyAudit,
  companyUser,
  deliveryRule,
  extra,
  product,
  productRate,
  publicPrice,
  serviceArea,
} from "@/lib/db/schema";
import { priceFor } from "@/lib/directory/price";
import { readCompanies } from "@/lib/directory/read";
import { toSeoCompany } from "@/lib/directory/site";
import { localDate } from "@/lib/pricing";
import { companyJsonLd } from "@/lib/seo";
import { db, form, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({ cookies: new Map<string, string>(), revalidateTag: vi.fn() }));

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

const TODAY = localDate("2027-04-10");

beforeAll(migrate);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-04-10T09:00:00Z"));
  await reset();
  await db.delete(accountUser);
  await db.insert(company).values([
    row("acme", { status: "claimed", dataSource: "company" }),
    row("other", { status: "claimed", dataSource: "company" }),
  ]);
  await db.insert(product).values([
    { id: "tub", companyId: "acme", type: "wood_tub", name: "Tünn" },
    { id: "theirs", companyId: "other", type: "wood_tub", name: "Teine" },
  ]);
  await db.insert(serviceArea).values({ companyId: "acme", type: "radius", radiusKm: 50 });
  await db
    .insert(deliveryRule)
    .values({ companyId: "acme", type: "per_km", params: { perKm: 100, freeKm: 10 }, selfPickup: true });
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
  mocks.revalidateTag.mockClear();
});
afterEach(() => vi.useRealTimers());

const submission = (fields: Record<string, string> = {}) =>
  form({ slug: "acme", "rate.tub.weekday": "90", "rate.tub.extraDay": "50", confirm: "on", extras: "0", ...fields });
const save = (fields?: Record<string, string>) => saveCompanyRates({}, submission(fields));
const oneExtra = { extras: "1", "extra.0.name": "Puud", "extra.0.price": "5", "extra.0.type": "per_booking" };

const read = async (slug = "acme", today = TODAY) => (await readCompanies(db, today)).find((c) => c.slug === slug)!;
const stored = async () => ({
  rates: await db.select().from(productRate),
  extras: await db.select().from(extra),
  status: (await db.select().from(company).where(eq(company.id, "acme")))[0].priceStatus,
});

describe("entering confirmed prices", () => {
  it("shows the first rate as a company-supplied from price", async () => {
    expect(await save()).toEqual({ saved: true });
    expect(await stored()).toMatchObject({
      status: "confirmed",
      rates: [{ productId: "tub", weekday: 9000, extraDay: 5000, weekend: null, confirmedAt: TODAY }],
    });
    const found = await read();
    expect(priceFor(found, TODAY)).toEqual({
      kind: "from",
      amount: 9000,
      source: expect.stringContaining("/rendifirma/acme"),
      checkedAt: TODAY,
    });
    expect(JSON.stringify(companyJsonLd(toSeoCompany(found, TODAY), "https://x.example", TODAY))).toContain("90.00");
    expect(mocks.revalidateTag).toHaveBeenCalled();
    expect(await db.select().from(companyAudit)).toMatchObject([{ action: "rates", userId: "u1" }]);
  });

  it("saves nothing without the confirmation", async () => {
    const answer = await saveCompanyRates({}, form({ slug: "acme", "rate.tub.weekday": "90", extras: "0" }));
    expect(answer.errors).toHaveProperty("confirm");
    expect(await stored()).toMatchObject({ status: "none", rates: [] });
  });

  it.each([
    [{ "rate.tub.weekday": "" }, "rate.tub.weekday"],
    [{ "rate.tub.weekday": "0" }, "rate.tub.weekday"],
    [{ "rate.tub.weekend": "palju" }, "rate.tub.weekend"],
    [{ "rate.tub.minDays": "15" }, "rate.tub.minDays"],
    [{ extras: "1", "extra.0.name": "Puud" }, "extra.0.price"],
    [{ extras: "1", "extra.0.price": "5", "extra.0.type": "per_day" }, "extra.0.name"],
  ])("refuses %o", async (fields, wrong) => {
    expect((await save(fields)).errors).toHaveProperty([wrong]);
    expect((await stored()).rates).toEqual([]);
  });

  it("refuses someone else's company", async () => {
    await expect(save({ slug: "other", "rate.theirs.weekday": "1" })).rejects.toThrow("NOT_FOUND");
    await expect(RatesPage({ params: Promise.resolve({ slug: "other" }) })).rejects.toThrow("NOT_FOUND");
    expect((await stored()).rates).toEqual([]);
  });

  it("ignores another company's product and extra", async () => {
    await db.insert(extra).values({ id: "x", companyId: "other", name: "Nende", priceType: "per_day", price: 100 });
    await save({ ...oneExtra, "extra.0.id": "x", "rate.theirs.weekday": "1" });
    expect((await db.select().from(productRate)).map((r) => r.productId)).toEqual(["tub"]);
    expect((await db.select().from(extra)).map((e) => [e.companyId, e.name]).sort()).toEqual([
      ["acme", "Puud"],
      ["other", "Nende"],
    ]);
  });

  it("needs the terms", async () => {
    await db.update(companyUser).set({ termsVersion: null, termsAcceptedAt: null });
    expect((await save()).errors).toHaveProperty("form");
    await expect(RatesPage({ params: Promise.resolve({ slug: "acme" }) })).rejects.toThrow("REDIRECT /minu/acme");
  });

  it("shows the stored values", async () => {
    await save(oneExtra);
    const html = renderToStaticMarkup(await RatesPage({ params: Promise.resolve({ slug: "acme" }) }));
    expect(html).toContain('value="90"');
    expect(html).toContain('value="Puud"');
  });

  it("goes back to none, or to the public price, when the last rate is removed", async () => {
    await save();
    await save({ "rate.tub.weekday": "", "rate.tub.extraDay": "" });
    expect(await stored()).toMatchObject({ status: "none", rates: [] });

    await db
      .insert(publicPrice)
      .values({ companyId: "acme", amount: 8000, sourceUrl: "https://acme.example", checkedAt: TODAY });
    await save();
    await save({ "rate.tub.weekday": "", "rate.tub.extraDay": "" });
    expect((await stored()).status).toBe("public_from");
  });
});

describe("prices visitors see", () => {
  it("replaces the public prices that the rate covers", async () => {
    await db.insert(publicPrice).values([
      { companyId: "acme", productId: "tub", amount: 5000, sourceUrl: "https://acme.example", checkedAt: TODAY },
      { companyId: "acme", amount: 4000, sourceUrl: "https://acme.example", checkedAt: TODAY },
    ]);
    await save(oneExtra);
    expect((await read()).prices).toEqual([expect.objectContaining({ amount: 9000 })]);
    await save({ ...oneExtra, "extra.0.mandatory": "on" });
    expect((await read()).prices).toEqual([expect.objectContaining({ amount: 9500 })]);
  });

  it("stops after 180 days and starts again when confirmed", async () => {
    await save();
    expect(priceFor(await read("acme", localDate("2027-10-07")), localDate("2027-10-07")).kind).toBe("from");
    const later = localDate("2027-10-08");
    expect(priceFor(await read("acme", later), later)).toEqual({ kind: "ask", reason: "NO_PRICE" });

    vi.setSystemTime(new Date("2027-10-08T09:00:00Z"));
    mocks.cookies.set(SESSION_COOKIE, await createSession(db, "u1", new Date()));
    await dashboard.confirmCompanyPrices({}, form({ slug: "acme" }));
    expect((await stored()).rates).toMatchObject([{ confirmedAt: later }]);
  });

  it("removes rates and extras with the prices", async () => {
    await save(oneExtra);
    await dashboard.hideCompanyPrices({}, form({ slug: "acme" }));
    expect(await stored()).toEqual({ status: "none", rates: [], extras: [] });
  });

  it("gives an unclaimed company nothing from its rates", async () => {
    await save();
    await db.update(company).set({ status: "unclaimed" }).where(eq(company.id, "acme"));
    const found = await read();
    expect(found.pricing).toBeUndefined();
    expect(priceFor(found, TODAY).kind).toBe("ask");
  });

  it("keeps confirmed status when the offer is saved again", async () => {
    await save();
    const detail = (await getCompanyDetail(db, "acme"))!;
    await dashboard.saveCompanyPrices(
      {},
      form({
        slug: "acme",
        products: "1",
        "product.0.id": detail.products[0].id,
        "product.0.type": "wood_tub",
        "product.0.name": "Tünn",
        "product.0.active": "on",
      }),
    );
    expect((await stored()).status).toBe("confirmed");
  });
});

describe("quote", () => {
  /** 25 km north of the company, Monday and Tuesday. */
  const QUERY = "from=2027-06-07&to=2027-06-08&mode=delivery&lat=58.624&lng=26.7";
  const ask = async (query: string, slug = "acme") => {
    const url = `https://x.example/api/companies/${slug}/quote?${query}`;
    const response = handleQuoteRequest(new Request(url), await read(slug), TODAY);
    return { status: response.status, body: (await response.json()) as QuoteBody };
  };

  it("totals the days and the delivery", async () => {
    await save();
    const { status, body } = await ask(QUERY);
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: true, days: 2, products: [{ name: "Tünn", total: 15_500 }] });
  });

  it("adds a chosen extra", async () => {
    await save(oneExtra);
    const [{ id }] = await db.select().from(extra);
    expect((await ask(`${QUERY}&extra=${id}`)).body).toMatchObject({ products: [{ total: 16_000 }] });
    expect((await ask(`${QUERY}&extra=${id}&extra=${id}`)).status).toBe(400);
    expect((await ask(`${QUERY}&extra=${id}:0`)).status).toBe(400);
  });

  it("gives the from price and the reason when there is no total", async () => {
    await save();
    await db.update(deliveryRule).set({ type: null, params: null });
    const { body } = await ask(QUERY);
    expect(body).toMatchObject({ ok: true, products: [{ from: 9000, reason: "Tarne hinda küsige ettevõttelt." }] });
    expect(JSON.stringify(body)).not.toContain('"total"');
  });

  it.each([
    "",
    "from=2027-04-09&mode=pickup",
    "from=2027-06-08&to=2027-06-07&mode=pickup",
    "from=2027-02-30&mode=pickup",
    "from=2027-06-01&to=2027-06-15&mode=pickup",
    "from=2027-06-07&mode=teleport",
    "from=2027-06-07&mode=delivery&lat=abc&lng=26.7",
    "from=2027-06-07&mode=delivery&lat=10&lng=10",
    "from=2027-06-07&mode=pickup&extra=nobody",
    "from=2027-06-07&mode=pickup&extra=:::",
  ])("refuses %j with a message and no price", async (query) => {
    await save();
    const { status, body } = await ask(query);
    expect(status).toBe(400);
    expect(body).toEqual({ ok: false, message: expect.any(String) });
  });

  it("refuses an extra of another company", async () => {
    await save();
    await db.insert(extra).values({ id: "x", companyId: "other", name: "Nende", priceType: "per_day", price: 100 });
    expect((await ask("from=2027-06-07&mode=pickup&extra=x")).status).toBe(400);
  });

  it("has nothing for a company without rates, or an unknown one", async () => {
    expect((await ask(QUERY)).status).toBe(404);
    expect(handleQuoteRequest(new Request("https://x.example/?from=2027-06-07"), null, TODAY).status).toBe(404);
  });
});
