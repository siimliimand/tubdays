/**
 * Parses the research CSV (format: docs/data/README.md). Pure: no database, file system or clock,
 * so the import script and a future admin upload share it.
 */
import Papa from "papaparse";
import { z } from "zod";
import { isLocalDate } from "../../pricing/dates";
import {
  COUNTY_CODES,
  deliveryParamsSchemas,
  PRODUCT_TYPES,
  type CompanyType,
  type CountyCode,
  type DeliveryParams,
  type DeliveryType,
  type ProductType,
} from "../validation";
import { isSameCompany } from "./identity";
import { slugify } from "../../geo/slug";

export const REQUIRED_COLUMNS = ["name", "lat", "lng", "source_url", "collected_at"] as const;

export const IMPORTED_COLUMNS = [
  ...REQUIRED_COLUMNS,
  "example",
  "slug",
  "legal_name",
  "registry_code",
  "company_type",
  "description",
  "website",
  "email",
  "phone",
  "facebook",
  "instagram",
  "address",
  "service_radius_km",
  "service_counties",
  "products",
  "delivery_type",
  "delivery_fee",
  "delivery_per_km",
  "delivery_free_km",
  "delivery_min_fee",
  "delivery_bands",
  "delivery_max_km",
  "delivery_round_trip",
  "self_pickup",
  "price_from",
  "price_wood_tub",
  "price_electric_tub",
  "price_jacuzzi",
  "price_sauna",
  "price_combo",
  "price_other",
  "price_note",
  "price_source_url",
  "price_checked_at",
] as const;

/** Kept in the spreadsheet for market research; not stored. */
export const RESEARCH_COLUMNS = [
  "price_weekday",
  "price_weekend",
  "price_extra_day",
  "deposit",
  "extras",
  "units_count",
  "booking_system",
  "notes",
] as const;

type Column = (typeof IMPORTED_COLUMNS)[number];

const PRODUCT_NAMES: Record<ProductType, string> = {
  wood_tub: "Puuküttega kümblustünn",
  electric_tub: "Elektriküttega kümblustünn",
  jacuzzi: "Mullivann",
  sauna: "Saun",
  combo: "Komplekt",
  other: "Muu rendiseade",
};

const COUNTY_NAMES = [
  "harju",
  "hiiu",
  "ida-viru",
  "jõgeva",
  "järva",
  "lääne",
  "lääne-viru",
  "põlva",
  "pärnu",
  "rapla",
  "saare",
  "tartu",
  "valga",
  "viljandi",
  "võru",
];

/** Code, "Harju", "Harjumaa" and "Harju maakond" → code. `COUNTY_NAMES` follows `COUNTY_CODES`. */
const COUNTIES = new Map<string, CountyCode>(
  COUNTY_CODES.flatMap((code, i) => {
    const name = COUNTY_NAMES[i];
    return [code.toLowerCase(), name, `${name}maa`, `${name} maakond`].map((key) => [key, code] as const);
  }),
);

const COMPANY_TYPE_ALIASES: Record<string, CompanyType> = {
  ou: "OU",
  oü: "OU",
  fie: "FIE",
  as: "AS",
  mtu: "MTU",
  mtü: "MTU",
  unknown: "unknown",
};

/** Which delivery columns each type uses, and which one it needs. */
const DELIVERY_COLUMNS: Record<DeliveryType, { uses: readonly Column[]; needs?: Column }> = {
  free: { uses: [] },
  fixed: { uses: ["delivery_fee"], needs: "delivery_fee" },
  per_km: { uses: ["delivery_per_km", "delivery_free_km", "delivery_min_fee"], needs: "delivery_per_km" },
  bands: { uses: ["delivery_bands"], needs: "delivery_bands" },
};
const DELIVERY_PARAM_COLUMNS = Object.values(DELIVERY_COLUMNS).flatMap(({ uses }) => uses);

export interface RowError {
  /** Spreadsheet row number; the header is row 1. */
  row: number;
  column: string;
  message: string;
}

export interface ProductRecord {
  type: ProductType;
  name: string;
  capacityPersons: number | null;
}

export interface PriceRecord {
  /** `null` for a company-wide price. */
  productType: ProductType | null;
  amount: number;
}

/** A validated row. `undefined` means the cell was blank. */
export interface CompanyRecord {
  row: number;
  slug?: string;
  name: string;
  legalName?: string;
  registryCode?: string;
  type?: CompanyType;
  description?: string;
  website?: string;
  email?: string;
  phone?: string;
  facebook?: string;
  instagram?: string;
  address?: string;
  lat: number;
  lng: number;
  serviceAreas: ({ type: "radius"; radiusKm: number } | { type: "county"; countyCodes: CountyCode[] })[];
  delivery?: {
    type: DeliveryType | null;
    params: DeliveryParams | null;
    maxKm?: number;
    selfPickup?: boolean;
  };
  products: ProductRecord[];
  prices: PriceRecord[];
  /** Set whenever `prices` isn't empty. */
  priceSource?: { url: string; checkedAt: string; note: string | null };
  sourceUrls: string[];
  collectedAt: string;
}

export interface ParseResult {
  records: CompanyRecord[];
  errors: RowError[];
  /** Non-blank data rows, including invalid and example rows. */
  rowsRead: number;
  exampleRows: number;
}

const list = (value: string) =>
  value
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);

function parseDecimal(value: string): number | undefined {
  const text = value.replace(/\s/g, "");
  return /^\d+([.,]\d+)?$/.test(text) ? Number(text.replace(",", ".")) : undefined;
}

/** Euros as written by people ("89,50 €", "1 200") → cents. */
export function parseMoney(value: string): number | undefined {
  const text = value
    .replace(/\s/g, " ")
    .replace(/€|eur/gi, "")
    .trim();
  const match = /^(\d{1,3}(?: \d{3})+|\d+)(?:[.,](\d{1,2}))?$/.exec(text);
  if (!match) return undefined;
  return Number(match[1].replaceAll(" ", "")) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

function parseDate(value: string): string | undefined {
  const estonian = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value);
  const iso = estonian ? `${estonian[3]}-${estonian[2].padStart(2, "0")}-${estonian[1].padStart(2, "0")}` : value;
  return isLocalDate(iso) ? iso : undefined;
}

function parseYesNo(value: string): boolean | undefined {
  const text = value.toLowerCase();
  if (["yes", "y", "jah", "true", "1"].includes(text)) return true;
  if (["no", "n", "ei", "false", "0"].includes(text)) return false;
  return undefined;
}

function parseUrl(value: string): string | undefined {
  if (/\s/.test(value)) return undefined;
  const text = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  if (!URL.canParse(text)) return undefined;
  const { protocol, hostname } = new URL(text);
  return /^https?:$/.test(protocol) && hostname.includes(".") ? text : undefined;
}

function parsePhone(value: string): string | undefined {
  const digits = value.replace(/\D/g, "").length;
  return /^\+?[\d\s()-]+$/.test(value) && digits >= 5 && digits <= 15 ? value : undefined;
}

function parseRow(cells: Partial<Record<Column, string>>, row: number): { record?: CompanyRecord; errors: RowError[] } {
  const errors: RowError[] = [];
  const fail = (column: string, message: string) => errors.push({ row, column, message });

  const text = (column: Column) => cells[column]?.trim() || undefined;

  /** A blank cell is `undefined`; an unreadable one is also an error. */
  function read<T>(column: Column, parse: (value: string) => T | undefined, expected: string): T | undefined {
    const value = text(column);
    if (value === undefined) return undefined;
    const parsed = parse(value);
    if (parsed === undefined) fail(column, `"${value}" is not ${expected}`);
    return parsed;
  }

  function mustFill(column: Column): void {
    if (text(column) === undefined) fail(column, "is required");
  }

  const url = (column: Column) => read(column, parseUrl, "a web address");
  const money = (column: Column) => read(column, parseMoney, "an amount in euros, like 89 or 89,50");
  const distance = (column: Column) =>
    read(column, (v) => parseDecimal(v) || undefined, "a distance in km above zero");
  const yesNo = (column: Column) => read(column, parseYesNo, "yes or no");

  REQUIRED_COLUMNS.forEach(mustFill);

  const name = text("name") ?? "";
  const slug = read(
    "slug",
    (v) => (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) ? v : undefined),
    'a slug (lowercase letters, digits and "-")',
  );
  if (name && !text("slug") && !slugify(name)) {
    fail("name", `no page address can be made from "${name}"; fill in the slug column`);
  }

  const coordinate = (column: "lat" | "lng", min: number, max: number) =>
    read(
      column,
      (v) => {
        const value = parseDecimal(v);
        return value !== undefined && value >= min && value <= max ? value : undefined;
      },
      `a coordinate in Estonia (decimal degrees, ${min} to ${max})`,
    );
  const lat = coordinate("lat", 57.5, 59.9);
  const lng = coordinate("lng", 21.5, 28.3);

  const serviceAreas: CompanyRecord["serviceAreas"] = [];
  const radiusKm = distance("service_radius_km");
  if (radiusKm !== undefined) serviceAreas.push({ type: "radius", radiusKm });
  const countyCodes = list(text("service_counties") ?? "").flatMap((county) => {
    const code = COUNTIES.get(county.toLowerCase().replace(/\s+/g, " "));
    if (!code) fail("service_counties", `"${county}" is not an Estonian county name or code`);
    return code ? [code] : [];
  });
  if (countyCodes.length) serviceAreas.push({ type: "county", countyCodes: [...new Set(countyCodes)].sort() });

  const products: ProductRecord[] = [];
  for (const item of list(text("products") ?? "")) {
    const [typeText, capacityText, ...rest] = item.split(":").map((part) => part.trim());
    const type = PRODUCT_TYPES.find((t) => t === typeText.toLowerCase());
    const capacity = capacityText === undefined ? null : Number(capacityText);
    if (!type) {
      fail("products", `"${typeText}" is not a product type (${PRODUCT_TYPES.join(", ")})`);
    } else if (rest.length || (capacity !== null && !(Number.isInteger(capacity) && capacity > 0 && capacity <= 100))) {
      fail("products", `"${item}" should look like ${type}:6 (persons)`);
    } else {
      const label = capacity === null ? PRODUCT_NAMES[type] : `${PRODUCT_NAMES[type]} (${capacity} inimest)`;
      if (products.some((p) => p.name === label)) fail("products", `"${item}" is listed twice`);
      else products.push({ type, name: label, capacityPersons: capacity });
    }
  }

  const delivery = parseDelivery();

  function parseDelivery(): CompanyRecord["delivery"] {
    const type = read(
      "delivery_type",
      (v) => (Object.keys(DELIVERY_COLUMNS) as DeliveryType[]).find((t) => t === v.toLowerCase()),
      "free, fixed, per_km or bands",
    );
    const maxKm = distance("delivery_max_km");
    const selfPickup = yesNo("self_pickup");
    const roundTrip = yesNo("delivery_round_trip");

    if (!type) {
      // Don't pile errors on top of an unreadable type.
      if (!text("delivery_type")) {
        for (const column of [...DELIVERY_PARAM_COLUMNS, "delivery_round_trip" as const]) {
          if (text(column)) fail(column, "needs delivery_type");
        }
      }
      if (maxKm === undefined && selfPickup === undefined) return undefined;
      return { type: null, params: null, maxKm, selfPickup };
    }

    const { uses, needs } = DELIVERY_COLUMNS[type];
    for (const column of DELIVERY_PARAM_COLUMNS) {
      if (text(column) && !uses.includes(column)) fail(column, `is not used when delivery_type is ${type}`);
    }
    if (needs && !text(needs)) fail(needs, `is required when delivery_type is ${type}`);

    const bands = () =>
      read(
        "delivery_bands",
        (value) => {
          const parsed = list(value).map((band) => {
            const [km, fee, ...rest] = band.split(":");
            return { toKm: parseDecimal(km), fee: parseMoney(fee ?? ""), extra: rest.length };
          });
          if (parsed.some((b) => !b.toKm || b.fee === undefined || b.extra)) return undefined;
          if (new Set(parsed.map((b) => b.toKm)).size !== parsed.length) return undefined;
          return parsed.map((b) => ({ toKm: b.toKm!, fee: b.fee! }));
        },
        "a list of distance:price pairs, like 20:15; 50:35",
      );

    const raw = {
      free: () => ({}),
      fixed: () => ({ amount: money("delivery_fee") }),
      per_km: () => ({
        perKm: money("delivery_per_km"),
        freeKm: read("delivery_free_km", parseDecimal, "a distance in km"),
        minFee: money("delivery_min_fee"),
      }),
      bands: () => ({ bands: bands() }),
    }[type]();

    // Drop blanks so the stored JSON has no empty keys.
    const filled = Object.fromEntries(Object.entries({ ...raw, roundTrip }).filter(([, v]) => v !== undefined));
    const params = deliveryParamsSchemas[type].safeParse(filled);
    return { type, params: params.success ? params.data : null, maxKm, selfPickup };
  }

  const prices: PriceRecord[] = [];
  const priceColumns = [
    ["price_from", null],
    ...PRODUCT_TYPES.map((type) => [`price_${type}`, type] as const),
  ] as const;
  for (const [column, productType] of priceColumns) {
    const amount = money(column);
    if (amount === undefined) continue;
    if (amount === 0) fail(column, "a price must be above zero");
    if (productType && !products.some((p) => p.type === productType)) {
      fail(column, `${productType} is not listed in the products column`);
    }
    prices.push({ productType, amount });
  }

  const collectedAt = read("collected_at", parseDate, "a date (2027-01-15 or 15.01.2027)");
  const checkedAt = read("price_checked_at", parseDate, "a date (2027-01-15 or 15.01.2027)") ?? collectedAt;
  const priceUrl = url("price_source_url");
  if (prices.length && !text("price_source_url")) fail("price_source_url", "is required when a price is given");

  const sourceUrls = list(text("source_url") ?? "").flatMap((value) => {
    const parsed = parseUrl(value);
    if (!parsed) fail("source_url", `"${value}" is not a web address`);
    return parsed ? [parsed] : [];
  });

  const record = {
    row,
    slug,
    name,
    legalName: text("legal_name"),
    registryCode: read("registry_code", (v) => (/^\d{8}$/.test(v) ? v : undefined), "an 8-digit registry code"),
    type: read("company_type", (v) => COMPANY_TYPE_ALIASES[v.toLowerCase()], "OU, FIE, AS, MTU or unknown"),
    description: text("description"),
    website: url("website"),
    email: read("email", (v) => (z.email().safeParse(v).success ? v : undefined), "one email address"),
    phone: read("phone", parsePhone, "one phone number"),
    facebook: url("facebook"),
    instagram: url("instagram"),
    address: text("address"),
    serviceAreas,
    delivery,
    products,
    prices,
    priceSource:
      prices.length && priceUrl && checkedAt
        ? { url: priceUrl, checkedAt, note: text("price_note") ?? null }
        : undefined,
    sourceUrls,
  };

  if (errors.length) return { errors };
  return { record: { ...record, lat: lat!, lng: lng!, collectedAt: collectedAt! }, errors };
}

/** Spreadsheets in an Estonian locale export with ";". Cells contain ";" too, so only the header decides. */
function detectDelimiter(text: string): string {
  const header = text.split(/\r?\n/, 1)[0];
  const count = (delimiter: string) => header.split(delimiter).length;
  return [",", ";", "\t"].reduce((best, d) => (count(d) > count(best) ? d : best));
}

export function parseCompaniesCsv(csv: string): ParseResult {
  // Drop the byte order mark and control characters that have no place in a spreadsheet cell.
  const text = csv.replace(/^\uFEFF/, "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
  const parsed = Papa.parse<string[]>(text, { delimiter: detectDelimiter(text) });
  const [header = [], ...rows] = parsed.data;
  const columns = header.map((cell) => cell.trim().toLowerCase());
  const result: ParseResult = { records: [], errors: [], rowsRead: 0, exampleRows: 0 };
  const fail = (row: number, column: string, message: string) => result.errors.push({ row, column, message });

  const known: readonly string[] = [...IMPORTED_COLUMNS, ...RESEARCH_COLUMNS];
  columns.forEach((column, i) => {
    if (!known.includes(column)) fail(1, column || `column ${i + 1}`, "unknown column; its values are ignored");
    else if (columns.indexOf(column) !== i) fail(1, column, "this column appears twice");
  });
  const missing = REQUIRED_COLUMNS.filter((column) => !columns.includes(column));
  missing.forEach((column) => fail(1, column, "required column is missing"));
  const duplicated = columns.some((column, i) => known.includes(column) && columns.indexOf(column) !== i);
  if (missing.length || duplicated) return result;

  // An unclosed quote swallows the rest of the file, so nothing after it can be trusted.
  const quoteError = parsed.errors.find((error) => error.type === "Quotes");
  if (quoteError) {
    fail((quoteError.row ?? 0) + 1, "file", `broken quoting: ${quoteError.message}`);
    return result;
  }

  const slugRows = new Map<string, number>();
  rows.forEach((cells, index) => {
    const row = index + 2;
    if (cells.every((cell) => !cell.trim())) return;
    result.rowsRead += 1;

    const values: Partial<Record<Column, string>> = Object.fromEntries(columns.map((c, i) => [c, cells[i] ?? ""]));
    if (parseYesNo(values.example?.trim() ?? "") === true) {
      result.exampleRows += 1;
      return;
    }
    if (cells.slice(columns.length).some((cell) => cell.trim())) {
      fail(row, "file", "more cells than the header has columns; check for an unquoted delimiter");
      return;
    }
    if (values.example?.trim() && parseYesNo(values.example.trim()) === undefined) {
      fail(row, "example", `"${values.example}" is not yes or no`);
      return;
    }

    const { record, errors } = parseRow(values, row);
    result.errors.push(...errors);
    if (!record) return;

    if (record.slug) {
      const first = slugRows.get(record.slug);
      if (first) return fail(row, "slug", `"${record.slug}" is already used on row ${first}`);
      slugRows.set(record.slug, row);
    }
    // Different slugs say the researcher means two companies.
    const twin = result.records.find(
      (other) => !(record.slug && other.slug && record.slug !== other.slug) && isSameCompany(record, other),
    );
    if (twin) {
      return fail(row, "name", `looks like the same company as row ${twin.row}; merge them or give each its own slug`);
    }
    result.records.push(record);
  });

  return result;
}
