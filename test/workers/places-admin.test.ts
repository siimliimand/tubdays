import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { savePlaceText } from "@/app/admin/places/actions";
import PlacesPage from "@/app/admin/places/page";
import PlaceTextPage from "@/app/admin/places/[slug]/page";
import PublicPlacePage from "@/app/tynni-rent/[slug]/page";
import { company, deliveryRule, place, publicPrice, serviceArea } from "@/lib/db/schema";
import { db, form, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({ token: null as string | null, revalidateTag: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(mocks.token ? { "cf-access-jwt-assertion": mocks.token } : {}),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
// Without the Next build "use cache" does nothing, so the public page reads the database each time.
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag, cacheTag: () => {}, cacheLife: () => {} }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/components/map/Map", () => ({ default: () => null }));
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
  await db.delete(place);
  mocks.token = "good";
  mocks.revalidateTag.mockClear();
});

const save = (slug: string, text: string) => savePlaceText({}, form({ slug, text }));
const stored = async (slug: string) =>
  (await db.select({ text: place.contentMd }).from(place).where(eq(place.slug, slug)))[0]?.text;

async function publicPage(slug: string): Promise<string> {
  return renderToStaticMarkup(await PublicPlacePage({ params: Promise.resolve({ slug }) }));
}
/** What an admin page's server component renders inside its Suspense boundary. */
async function render<P>(element: React.ReactElement): Promise<string> {
  const { type, props } = (element.props as { children: React.ReactElement<P> }).children;
  return renderToStaticMarkup(await (type as (props: P) => Promise<React.ReactElement>)(props as P));
}
const list = () => render(PlacesPage());
const editor = (slug: string) => render(PlaceTextPage({ params: Promise.resolve({ slug }) }));

/** A company in Keila that delivers 10 km around it, with a public price. */
async function companyInKeila() {
  await db.insert(company).values(row("a", { name: "Acme", lat: 59.31, lng: 24.42, priceStatus: "public_from" }));
  await db.insert(serviceArea).values({ companyId: "a", type: "radius", radiusKm: 10 });
  await db.insert(deliveryRule).values({ companyId: "a", selfPickup: true });
  await db.insert(publicPrice).values({
    companyId: "a",
    amount: 8000,
    sourceUrl: "https://example.invalid/hinnad",
    checkedAt: new Date().toISOString().slice(0, 10),
  });
}

describe.each([null, "forged.token.value"])("with the token %j", (token) => {
  beforeEach(() => {
    mocks.token = token;
  });

  it("does not show the pages", async () => {
    await expect(list()).rejects.toThrow("NOT_FOUND");
    await expect(editor("keila")).rejects.toThrow("NOT_FOUND");
  });

  it("changes nothing", async () => {
    await expect(save("keila", "Tekst")).rejects.toThrow("NOT_FOUND");
    expect(await db.select().from(place)).toEqual([]);
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });
});

describe("saving", () => {
  it("shows the text on the public page", async () => {
    expect(await save("keila", "  Esimene rida\r\nteine rida ")).toEqual({ saved: true });
    expect(await stored("keila")).toBe("Esimene rida\nteine rida");
    expect(await publicPage("keila")).toContain("Esimene rida\nteine rida");
    expect(mocks.revalidateTag).toHaveBeenCalledExactlyOnceWith("directory", { expire: 0 });
  });

  it("keeps the other fields of a seeded place", async () => {
    const seeded = { slug: "keila", name: "Keila", type: "town" as const, countyCode: "EE-37", lat: 1, lng: 2 };
    await db.insert(place).values(seeded);
    await save("keila", "Tekst");
    expect(await db.select().from(place)).toMatchObject([{ ...seeded, contentMd: "Tekst" }]);
  });

  it("shows markup as characters", async () => {
    await save("keila", "<script>alert(1)</script>");
    const html = await publicPage("keila");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)");
  });

  it("clears the text when the field is emptied", async () => {
    await save("keila", "Tekst");
    expect(await save("keila", " \n ")).toEqual({ saved: true });
    expect(await stored("keila")).toBeNull();
    expect(await publicPage("keila")).not.toContain("whitespace-pre-line");
  });

  it("refuses another place's text with the name changed", async () => {
    await save("saue", "Saue linnas on suvi kiire.");
    mocks.revalidateTag.mockClear();
    const result = await save("keila", "Keila linnas on suvi  kiire.");
    expect(result.errors?.text).toContain("Saue");
    expect(await stored("keila")).toBeUndefined();
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });

  it("lets a place keep its own text", async () => {
    await save("saue", "Saue linnas on suvi kiire.");
    expect(await save("saue", "Saue linnas on suvi kiire.")).toEqual({ saved: true });
  });

  it("refuses a text over 3000 characters", async () => {
    expect(await save("keila", "a".repeat(3000))).toEqual({ saved: true });
    expect(await save("keila", "b".repeat(3001))).toHaveProperty("errors.text");
    expect(await stored("keila")).toBe("a".repeat(3000));
  });

  it("refuses an unknown place", async () => {
    expect(await save("atlantis", "Tekst")).toHaveProperty("errors.form");
    expect(await db.select().from(place)).toEqual([]);
  });
});

describe("the list", () => {
  it("has every place, towns without text first and by company count", async () => {
    await companyInKeila();
    await save("tallinn", "Tallinna tekst");
    const html = await list();
    const position = (slug: string) => {
      const found = html.indexOf(`href="/admin/places/${slug}"`);
      expect(found, slug).toBeGreaterThan(-1);
      return found;
    };
    // Keila has a company, Paide has none; then places that aren't towns, then those with a text.
    expect(position("keila")).toBeLessThan(position("paide"));
    expect(position("paide")).toBeLessThan(position("harju-maakond"));
    expect(position("harju-maakond")).toBeLessThan(position("tallinn"));
  });
});

describe("the editor", () => {
  it("shows the stored text and the facts", async () => {
    await companyInKeila();
    await save("keila", "Keila tekst");
    const html = await editor("keila");
    expect(html).toContain("Keila tekst</textarea>");
    expect(html).toContain("Siia teenindavaid ettevõtteid: 1");
    expect(html).toMatch(/alates 80\s€/);
    expect(html).toContain("Lähim ettevõte: Acme");
    expect(html).toContain("Ise järele tulla saab: 1");
  });

  it("says that a place without companies stays noindex", async () => {
    expect(await editor("keila")).toContain("noindex");
  });

  it("is not found for an unknown place", async () => {
    await expect(editor("atlantis")).rejects.toThrow("NOT_FOUND");
  });
});
