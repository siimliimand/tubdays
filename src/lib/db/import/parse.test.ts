import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IMPORTED_COLUMNS, parseCompaniesCsv, parseMoney, RESEARCH_COLUMNS } from "./parse";
import { csv } from "./test-csv";

const template = readFileSync("docs/data/companies-template.csv", "utf8");

/** Parses one row and returns it with the columns that had errors. */
function one(row: Record<string, string>) {
  const { records, errors } = parseCompaniesCsv(csv(row));
  return { record: records[0], columns: errors.map((e) => e.column) };
}

describe("template", () => {
  it("parses without errors and skips the example row", () => {
    expect(parseCompaniesCsv(template)).toEqual({ records: [], errors: [], rowsRead: 1, exampleRows: 1 });
  });

  it("has a valid example row", () => {
    const { records, errors } = parseCompaniesCsv(template.replace("\nyes,", "\n,"));
    expect(errors).toEqual([]);
    expect(records[0]).toMatchObject({
      registryCode: "00000000",
      serviceAreas: [
        { type: "radius", radiusKm: 50 },
        { type: "county", countyCodes: ["EE-64", "EE-79"] },
      ],
      delivery: { type: "per_km", params: { perKm: 80, freeKm: 10, minFee: 1500, roundTrip: false }, maxKm: 100 },
      prices: [
        { productType: "wood_tub", amount: 8950 },
        { productType: "sauna", amount: 15000 },
      ],
      priceSource: { url: "https://example.com/hinnad", checkedAt: "2027-01-15" },
    });
  });

  it("lists every column the importer knows", () => {
    const header = template.split("\n")[0].split(",");
    expect([...header].sort()).toEqual([...IMPORTED_COLUMNS, ...RESEARCH_COLUMNS].sort());
  });

  it("is documented column by column", () => {
    const readme = readFileSync("docs/data/README.md", "utf8");
    const missing = [...IMPORTED_COLUMNS, ...RESEARCH_COLUMNS].filter((c) => !readme.includes(`\`${c}\``));
    expect(missing).toEqual([]);
  });
});

describe("row errors", () => {
  it("reports a bad coordinate with its row and keeps the other rows", () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({ name: `Firma ${i + 2}`, ...(i === 5 && { lat: "59,4x" }) }));
    const { records, errors } = parseCompaniesCsv(csv(...rows));
    expect(errors).toEqual([{ row: 7, column: "lat", message: expect.stringContaining("59,4x") }]);
    expect(records.map((r) => r.row)).toEqual([2, 3, 4, 5, 6, 8, 9]);
  });

  it("requires a source for a public price", () => {
    const { record, columns } = one({ price_from: "89" });
    expect(record).toBeUndefined();
    expect(columns).toEqual(["price_source_url"]);
  });

  it("dates a price check with the collection date by default", () => {
    const { record } = one({ price_from: "89 €", price_source_url: "example.com/hinnad" });
    expect(record.prices).toEqual([{ productType: null, amount: 8900 }]);
    expect(record.priceSource).toEqual({ url: "https://example.com/hinnad", checkedAt: "2027-01-15", note: null });
  });

  it.each(["name", "lat", "lng", "source_url", "collected_at"])("requires %s", (column) => {
    expect(one({ [column]: "" }).columns).toEqual([column]);
  });

  it.each<[string, string]>([
    ["lat", "26.7"],
    ["registry_code", "1234"],
    ["email", "not an email"],
    ["phone", "call us"],
    ["website", "no website yet"],
    ["website", "javascript:alert(1)"],
    ["company_type", "GmbH"],
    ["collected_at", "2027-02-30"],
    ["service_counties", "Atlantis"],
    ["service_radius_km", "0"],
    ["products", "boat"],
    ["slug", "Not A Slug"],
    ["self_pickup", "maybe"],
    ["delivery_type", "drone"],
    ["delivery_fee", "10"],
  ])("rejects %s = %s", (column, value) => {
    expect(one({ [column]: value }).columns).toEqual([column]);
  });

  it("rejects a per_km rule without a rate", () => {
    expect(one({ delivery_type: "per_km" }).columns).toEqual(["delivery_per_km"]);
  });

  it("rejects a per-type price for a product that isn't listed", () => {
    const { columns } = one({ products: "sauna", price_wood_tub: "80", price_source_url: "example.com" });
    expect(columns).toEqual(["price_wood_tub"]);
  });

  it("reports unknown columns without dropping rows", () => {
    const { records, errors } = parseCompaniesCsv(csv({ lattitude: "1" }));
    expect(errors).toEqual([{ row: 1, column: "lattitude", message: expect.any(String) }]);
    expect(records).toHaveLength(1);
  });

  it("returns no records when a required column is missing", () => {
    const { records, errors } = parseCompaniesCsv("name,lat\nA,58");
    expect(records).toEqual([]);
    expect(errors.map((e) => e.column)).toEqual(["lng", "source_url", "collected_at"]);
  });

  it("rejects the same company listed twice", () => {
    const { records, errors } = parseCompaniesCsv(
      csv({ phone: "+372 5000 0001" }, { phone: "50000001", lat: "58.4" }),
    );
    expect(records).toHaveLength(1);
    expect(errors).toEqual([{ row: 3, column: "name", message: expect.stringContaining("row 2") }]);
  });

  it("rejects a repeated slug", () => {
    const { errors } = parseCompaniesCsv(csv({ slug: "a" }, { name: "Other", slug: "a" }));
    expect(errors).toMatchObject([{ row: 3, column: "slug" }]);
  });
});

describe("forgiving formats", () => {
  it.each<[string, number]>([
    ["89,50 €", 8950],
    ["89.5", 8950],
    ["€89", 8900],
    ["89 EUR", 8900],
    ["1 200 €", 120000],
    ["1\u00a0200,05", 120005],
  ])("price %s", (text, cents) => expect(parseMoney(text)).toBe(cents));

  it.each(["1,200", "about 90", "89-99", "-5", ""])("rejects price %j", (text) => {
    expect(parseMoney(text)).toBeUndefined();
  });

  it("reads comma decimals, Estonian dates, county names and delivery bands", () => {
    const { record } = one({
      lat: "58,378",
      collected_at: "5.1.2027",
      company_type: "OÜ",
      service_counties: "Harju maakond; ee-79; Tartumaa",
      delivery_type: "bands",
      delivery_bands: "20:15; 50:35,50",
    });
    expect(record).toMatchObject({
      lat: 58.378,
      collectedAt: "2027-01-05",
      type: "OU",
      serviceAreas: [{ type: "county", countyCodes: ["EE-37", "EE-79"] }],
      delivery: {
        type: "bands",
        params: {
          bands: [
            { toKm: 20, fee: 1500 },
            { toKm: 50, fee: 3550 },
          ],
        },
      },
    });
  });

  it("reads a semicolon-delimited export with a byte order mark", () => {
    const text = '\uFEFFname;lat;lng;source_url;collected_at;products\nA;58,4;26,7;example.com;2027-01-15;"sauna; wood_tub"';
    const { records, errors } = parseCompaniesCsv(text);
    expect(errors).toEqual([]);
    expect(records[0].products.map((p) => p.type)).toEqual(["sauna", "wood_tub"]);
  });

  it("stops at broken quoting", () => {
    const { records, errors } = parseCompaniesCsv('name,lat,lng,source_url,collected_at\n"A,58,26,x.ee,2027-01-15');
    expect(records).toEqual([]);
    expect(errors[0].column).toBe("file");
  });
});
