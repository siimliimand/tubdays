import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { d1Runner } from "@/lib/admin/runner";
import { MAX_CSV_BYTES, readCsvUpload } from "@/lib/admin/upload";
import { loadState, runImport } from "@/lib/db/import/run";
import { csv } from "@/lib/db/import/test-csv";
import { migrate, reset } from "./admin-helpers";

beforeAll(migrate);
beforeEach(async () => {
  await reset();
});

const runner = d1Runner(env.DB);
const upload = (content: BlobPart) => readCsvUpload(new File([content], "companies.csv"));

/** 500 companies with every kind of fact, apart enough not to be taken for each other. */
const large = csv(
  ...Array.from({ length: 500 }, (_, i) => ({
    name: `Test Tünnirent ${i} O'Brien`,
    phone: `+372 5${String(i).padStart(6, "0")}`,
    email: `info${i}@example.com`,
    description: "Puuküttega tünnid; transport kokkuleppel. ".repeat(5),
    service_radius_km: "40",
    service_counties: "Tartumaa",
    products: "wood_tub:6; sauna",
    delivery_type: "per_km",
    delivery_per_km: "0,80",
    price_wood_tub: "89",
    price_source_url: "https://example.com/hinnad",
  })),
);

describe("D1 runner", () => {
  it("previews and imports a 500-row file", async () => {
    const preview = await runImport(large, runner, { dryRun: true });
    expect(preview).toMatchObject({ rowsRead: 500, valid: 500, invalid: 0, errors: [] });
    expect(preview.created).toHaveLength(500);
    expect((await loadState(runner)).company).toEqual([]);

    const applied = await runImport(large, runner);
    expect(applied.statementCount).toBe(preview.statementCount);
    const state = await loadState(runner);
    expect(state.company).toHaveLength(500);
    expect(state.product).toHaveLength(1000);
    expect(state.publicPrice).toHaveLength(500);

    expect(await runImport(large, runner, { dryRun: true })).toMatchObject({ statementCount: 0, updated: [] });
  });

  it("writes all or nothing", async () => {
    const insert = (slug: string) =>
      `insert into company (id, slug, name, lat, lng, created_at, updated_at) values ('${slug}', 'x', 'x', 58, 26, '', '')`;
    await expect(runner.execute([insert("a"), insert("b")])).rejects.toThrow();
    expect((await loadState(runner)).company).toEqual([]);
  });
});

describe("file checks", () => {
  it("reads UTF-8, with or without a byte order mark", async () => {
    expect(await upload("name\nÕie")).toEqual({ ok: true, csv: "name\nÕie" });
    expect(await upload("\uFEFFname")).toEqual({ ok: true, csv: "name" });
  });

  it.each([
    ["Windows-1257", new Uint8Array([0x6e, 0x61, 0x6d, 0x65, 0x0a, 0xf5, 0x69, 0x65])],
    ["UTF-16", new Uint8Array([0xff, 0xfe, 0x6e, 0x00])],
    ["UTF-16 without a mark", new Uint8Array([0x6e, 0x00, 0x61, 0x00])],
    ["already damaged text", "n\uFFFDme"],
  ])("rejects %s", async (_name, content) => {
    expect(await upload(content)).toEqual({ ok: false, error: "admin.import.notUtf8" });
  });

  it("accepts 1 MB and rejects more", async () => {
    expect((await upload("a".repeat(MAX_CSV_BYTES))).ok).toBe(true);
    expect(await upload("a".repeat(MAX_CSV_BYTES + 1))).toEqual({ ok: false, error: "admin.import.tooLarge" });
  });

  it("asks for a file", async () => {
    for (const file of [null, "text", new File([], "empty.csv")]) {
      expect(await readCsvUpload(file)).toEqual({ ok: false, error: "admin.import.noFile" });
    }
  });
});
