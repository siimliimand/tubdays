/// <reference types="@cloudflare/vitest-plugin/types" />
/// <reference types="vite/client" />
import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { GET as llms } from "@/app/llms.txt/route";
import { GET as robots } from "@/app/robots.txt/route";
import { GET as sitemap } from "@/app/sitemap.xml/route";
import { createDb } from "@/lib/db/client";
import { company, product, serviceArea } from "@/lib/db/schema";

// The pool has no Next.js request or cache: reads go straight to the database.
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

const files = import.meta.glob<string>("../../migrations/*.sql", { query: "?raw", import: "default", eager: true });
const migrations = Object.entries(files)
  .sort()
  .map(([name, sql]) => ({ name, queries: sql.split("--> statement-breakpoint").map((q) => q.trim()) }));

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  const db = createDb(env.DB);
  await db.delete(company);
  const at = "2027-01-01T00:00:00.000Z";
  const row = (slug: string) => ({ id: slug, slug, name: slug, lat: 58.38, lng: 26.72, createdAt: at, updatedAt: at });
  await db.insert(company).values([
    { ...row("avalik"), lastCheckedAt: "2027-01-15" },
    { ...row("peidetud"), status: "hidden" },
  ]);
  await db.insert(serviceArea).values({ companyId: "avalik", type: "radius", radiusKm: 5 });
  await db.insert(product).values([
    { companyId: "avalik", type: "sauna", name: "Saun" },
    { companyId: "peidetud", type: "wood_tub", name: "Tünn" },
  ]);
});

describe("crawl files", () => {
  it("lists public companies and places that have them in the sitemap", async () => {
    const response = await sitemap();
    expect(response.headers.get("content-type")).toContain("application/xml");
    const xml = await response.text();
    expect(xml).toContain("<loc>https://tubdays.com/rendifirma/avalik</loc><lastmod>2027-01-15</lastmod>");
    expect(xml).toContain("https://tubdays.com/tynni-rent/tartu<");
    expect(xml).not.toContain("peidetud");
    expect(xml).not.toContain("tynni-rent/tallinn");
  });

  it("lists only indexable content pages", async () => {
    const xml = await (await sitemap()).text();
    const text = await (await llms()).text();
    for (const path of ["/haagissaun", "/firmadele"]) {
      expect(xml).toContain(`<loc>https://tubdays.com${path}</loc>`);
      expect(text).toContain(`(https://tubdays.com${path})`);
    }
    // No public company offers these, and no guide is approved yet.
    for (const path of ["/puukyttega-tynn", "/elektriline-mullivann", "/juhend"]) {
      expect(xml).not.toContain(path);
      expect(text).not.toContain(path);
    }
  });

  it("names the disallowed paths and the sitemap in robots.txt", async () => {
    const text = await robots().text();
    for (const path of ["/go/", "/admin", "/api/", "/otsi"]) expect(text).toContain(`Disallow: ${path}`);
    expect(text).toContain("Sitemap: https://tubdays.com/sitemap.xml");
  });

  it("links the places with companies in llms.txt", async () => {
    const text = await (await llms()).text();
    expect(text).toContain("(https://tubdays.com/tynni-rent/tartu)");
    expect(text).not.toContain("tynni-rent/tallinn");
  });
});
