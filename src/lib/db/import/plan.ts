/**
 * Works out what an import changes: matches rows to existing companies, assigns slugs and builds the
 * SQL statements. Pure apart from new UUIDs. Running the same rows twice yields no statements the
 * second time.
 */
import { eq, type InferSelectModel } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { company, companySource, deliveryRule, product, publicPrice, serviceArea } from "../schema";
import { slugify } from "../../geo/slug";
import type { SourceField } from "../validation";
import {
  hasContacts,
  isSameCompany,
  normalizeName,
  registryConflict,
  sameLocation,
  sharedContacts,
} from "./identity";
import type { CompanyRecord } from "./parse";
import { uniqueSlug } from "./slug";

/** The rows an import reads and writes. */
export const IMPORT_TABLES = { company, companySource, serviceArea, deliveryRule, product, publicPrice };

export type DirectoryState = {
  [K in keyof typeof IMPORT_TABLES]: InferSelectModel<(typeof IMPORT_TABLES)[K]>[];
};

type Company = DirectoryState["company"][number];

export interface Statement {
  toSQL(): { sql: string; params: unknown[] };
}

export interface ImportChanges {
  statements: Statement[];
  created: { row: number; slug: string; name: string }[];
  updated: { row: number; slug: string; changes: string[] }[];
  unchanged: { row: number; slug: string }[];
  /** Companies that asked to be removed. Nothing about them is written. */
  removed: { row: number; slug: string }[];
  /** Differences ignored because the company manages its own data. */
  skippedFields: { row: number; slug: string; field: string }[];
}

/** Only builds statements; running them is the caller's job. */
const build = drizzle(async () => ({ rows: [] }));

/** Labels of bookkeeping changes, which aren't worth reporting as skipped fields. */
const BOOKKEEPING = ["lastCheckedAt", "priceStatus", "sources"];

const json = (value: unknown): string =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v,
  );

/** Finds the existing company for each row, or `undefined` for a new one. */
function matchRows(records: readonly CompanyRecord[], companies: readonly Company[]): Map<CompanyRecord, Company> {
  const matches = new Map<CompanyRecord, Company>();
  const claimed = new Set<string>();
  const assign = (record: CompanyRecord, found: Company | undefined) => {
    if (!found) return;
    matches.set(record, found);
    claimed.add(found.id);
  };
  const free = () => companies.filter((c) => !claimed.has(c.id));

  for (const record of records.filter((r) => r.slug)) {
    assign(record, companies.find((c) => c.slug === record.slug));
  }

  const slugless = records.filter((r) => !r.slug);
  for (const record of slugless) {
    const candidates = free()
      .filter((c) => isSameCompany(record, c))
      .sort((a, b) => sharedContacts(record, b) - sharedContacts(record, a) || a.slug.localeCompare(b.slug));
    assign(record, candidates[0]);
  }

  // A company that changed its details: accept a match by name when there is no one to confuse it with.
  for (const record of slugless.filter((r) => !matches.has(r))) {
    const name = normalizeName(record.name);
    const sameName = (other: { name: string }) => normalizeName(other.name) === name;
    const candidates = free().filter(sameName);
    if (candidates.length !== 1 || slugless.filter((r) => !matches.has(r) && sameName(r)).length !== 1) continue;
    const [candidate] = candidates;
    const noContacts = !hasContacts(record) && !hasContacts(candidate);
    if (!registryConflict(record, candidate) && (noContacts || sameLocation(record, candidate))) {
      assign(record, candidate);
    }
  }
  return matches;
}

/** Company columns that differ. Blank cells never erase a stored value. */
function companyChanges(record: CompanyRecord, existing: Company): Partial<Company> {
  const incoming: Partial<Company> = {
    name: record.name,
    legalName: record.legalName,
    registryCode: record.registryCode,
    type: record.type === "unknown" ? undefined : record.type,
    description: record.description,
    website: record.website,
    email: record.email,
    phone: record.phone,
    facebook: record.facebook,
    instagram: record.instagram,
    address: record.address,
    lat: record.lat,
    lng: record.lng,
    priceStatus: record.prices.length && existing.priceStatus === "none" ? "public_from" : undefined,
    lastCheckedAt:
      !existing.lastCheckedAt || record.collectedAt > existing.lastCheckedAt ? record.collectedAt : undefined,
  };
  return Object.fromEntries(
    Object.entries(incoming).filter(([key, value]) => value !== undefined && value !== existing[key as keyof Company]),
  );
}

/** Statements for the rows belonging to a company, with a label for each kind of change. */
function childChanges(record: CompanyRecord, companyId: string, state: DirectoryState) {
  const statements: Statement[] = [];
  const labels = new Set<string>();
  const change = (label: string, statement: Statement) => {
    labels.add(label);
    statements.push(statement);
  };
  const own = <T extends { companyId: string }>(rows: T[]) => rows.filter((row) => row.companyId === companyId);

  if (record.serviceAreas.length) {
    // Polygons aren't in the CSV, so leave them alone.
    const existing = own(state.serviceArea).filter((area) => area.type !== "polygon");
    const incoming = record.serviceAreas.map((area) => ({ radiusKm: null, countyCodes: null, ...area }));
    const comparable = (areas: { type: string; radiusKm: number | null; countyCodes: unknown }[]) =>
      json(areas.map((a) => json({ type: a.type, radiusKm: a.radiusKm, countyCodes: a.countyCodes })).sort());
    if (comparable(existing) !== comparable(incoming)) {
      for (const area of existing) {
        change("service_area", build.delete(serviceArea).where(eq(serviceArea.id, area.id)));
      }
      for (const area of incoming) change("service_area", build.insert(serviceArea).values({ companyId, ...area }));
    }
  }

  if (record.delivery) {
    const existing = own(state.deliveryRule)[0];
    const { type, params, maxKm, selfPickup } = record.delivery;
    // Without a type only the filled cells change; with one the whole rule is replaced.
    const next = {
      type: type ?? existing?.type ?? null,
      params: type ? params : (existing?.params ?? null),
      maxKm: maxKm ?? (type ? null : (existing?.maxKm ?? null)),
      selfPickup: selfPickup ?? existing?.selfPickup ?? false,
    };
    if (!existing) {
      change("delivery", build.insert(deliveryRule).values({ companyId, ...next }));
    } else if (
      json(next) !==
      json({
        type: existing.type,
        params: existing.params,
        maxKm: existing.maxKm,
        selfPickup: existing.selfPickup,
      })
    ) {
      change("delivery", build.update(deliveryRule).set(next).where(eq(deliveryRule.id, existing.id)));
    }
  }

  const productIds = new Map<string, string>();
  if (record.products.length) {
    const existing = own(state.product);
    for (const incoming of record.products) {
      const found = existing.find((p) => p.type === incoming.type && p.name === incoming.name);
      const id = found?.id ?? crypto.randomUUID();
      // The first listed product of a type takes that type's price.
      if (!productIds.has(incoming.type)) productIds.set(incoming.type, id);
      if (!found) change("products", build.insert(product).values({ id, companyId, ...incoming }));
      else if (!found.active) change("products", build.update(product).set({ active: true }).where(eq(product.id, id)));
    }
    for (const old of existing) {
      if (old.active && !record.products.some((p) => p.type === old.type && p.name === old.name)) {
        change("products", build.update(product).set({ active: false }).where(eq(product.id, old.id)));
      }
    }
  }

  const source = record.priceSource;
  if (record.prices.length && source) {
    const stale = new Map(own(state.publicPrice).map((price) => [price.productId, price]));
    for (const { productType, amount } of record.prices) {
      const productId = productType ? productIds.get(productType)! : null;
      const next = { amount, sourceUrl: source.url, checkedAt: source.checkedAt, note: source.note };
      const found = stale.get(productId);
      stale.delete(productId);
      if (!found) {
        change("prices", build.insert(publicPrice).values({ companyId, productId, ...next }));
      } else if (
        found.amount !== next.amount ||
        found.sourceUrl !== next.sourceUrl ||
        found.checkedAt !== next.checkedAt ||
        found.note !== next.note
      ) {
        change("prices", build.update(publicPrice).set(next).where(eq(publicPrice.id, found.id)));
      }
    }
    // The row states the full set of prices, so drop the ones it no longer has.
    for (const old of stale.values()) {
      change("prices", build.delete(publicPrice).where(eq(publicPrice.id, old.id)));
    }
  }

  const facts: [SourceField, boolean][] = [
    ["contacts", Boolean(record.website || record.email || record.phone || record.facebook || record.instagram)],
    ["location", true],
    ["service_area", record.serviceAreas.length > 0],
    ["delivery", Boolean(record.delivery)],
    ["products", record.products.length > 0],
  ];
  const sources = facts.flatMap(([field, present]) =>
    present ? record.sourceUrls.map((sourceUrl) => ({ field, sourceUrl, collectedAt: record.collectedAt })) : [],
  );
  if (source) sources.push({ field: "prices", sourceUrl: source.url, collectedAt: source.checkedAt });

  const known = new Map(own(state.companySource).map((s) => [`${s.field} ${s.sourceUrl}`, s]));
  for (const incoming of sources) {
    const key = `${incoming.field} ${incoming.sourceUrl}`;
    const found = known.get(key);
    if (!found) {
      const row = { id: crypto.randomUUID(), companyId, ...incoming };
      known.set(key, row);
      change("sources", build.insert(companySource).values(row));
    } else if (incoming.collectedAt > found.collectedAt) {
      change(
        "sources",
        build.update(companySource).set({ collectedAt: incoming.collectedAt }).where(eq(companySource.id, found.id)),
      );
    }
  }

  return { statements, labels: [...labels] };
}

export function planImport(records: readonly CompanyRecord[], state: DirectoryState, now: Date): ImportChanges {
  const changes: ImportChanges = {
    statements: [],
    created: [],
    updated: [],
    unchanged: [],
    removed: [],
    skippedFields: [],
  };
  const matches = matchRows(records, state.company);
  const takenSlugs = new Set([...state.company.map((c) => c.slug), ...records.flatMap((r) => r.slug ?? [])]);
  const timestamp = now.toISOString();

  for (const record of records) {
    const { row } = record;
    const existing = matches.get(record);

    if (!existing) {
      const slug = record.slug ?? uniqueSlug(slugify(record.name), takenSlugs);
      takenSlugs.add(slug);
      const id = crypto.randomUUID();
      changes.statements.push(
        build.insert(company).values({
          id,
          slug,
          name: record.name,
          legalName: record.legalName,
          registryCode: record.registryCode,
          type: record.type ?? "unknown",
          description: record.description,
          website: record.website,
          email: record.email,
          phone: record.phone,
          facebook: record.facebook,
          instagram: record.instagram,
          address: record.address,
          lat: record.lat,
          lng: record.lng,
          status: "unclaimed",
          dataSource: "public",
          priceStatus: record.prices.length ? "public_from" : "none",
          lastCheckedAt: record.collectedAt,
          createdAt: timestamp,
          updatedAt: timestamp,
        }),
        ...childChanges(record, id, state).statements,
      );
      changes.created.push({ row, slug, name: record.name });
      continue;
    }

    const { id, slug } = existing;
    if (existing.status === "removed") {
      changes.removed.push({ row, slug });
      continue;
    }

    const fields = companyChanges(record, existing);
    const children = childChanges(record, id, state);
    const labels = [...Object.keys(fields), ...children.labels];

    if (existing.dataSource === "company") {
      const skipped = labels.filter((label) => !BOOKKEEPING.includes(label));
      changes.skippedFields.push(...skipped.map((field) => ({ row, slug, field })));
      changes.unchanged.push({ row, slug });
    } else if (labels.length === 0) {
      changes.unchanged.push({ row, slug });
    } else {
      changes.statements.push(
        build
          .update(company)
          .set({ ...fields, updatedAt: timestamp })
          .where(eq(company.id, id)),
        ...children.statements,
      );
      changes.updated.push({ row, slug, changes: labels });
    }
  }

  return changes;
}
