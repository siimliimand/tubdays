/** Uncached directory queries and row mapping. Pages use the cached reads in `./index`. */
import { and, asc, eq, getTableColumns, notInArray } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { publicCompanies } from "@/lib/db/queries";
import {
  company,
  companyPhoto,
  deliveryRule,
  extra,
  place,
  product,
  productRate,
  publicPrice,
  serviceArea,
} from "@/lib/db/schema";
import { NON_PUBLIC_STATUSES, serviceAreaSchema, toDeliveryRule } from "@/lib/db/validation";
import type { ServiceArea } from "@/lib/geo";
import { photoUrl } from "@/lib/photos/files";
import { companySource } from "@/lib/account/source";
import { isFresh } from "@/lib/estimate/calculate";
import { fromPrice, isLocalDate, type DeliveryRule, type LocalDate } from "@/lib/pricing";
import { estonianDate } from "./today";
import type { DirectoryCompany, DirectoryPricing, DirectoryRate } from "./types";

function toServiceArea(row: typeof serviceArea.$inferSelect): ServiceArea[] {
  const parsed = serviceAreaSchema.safeParse(row);
  // A broken row must not take the whole directory down.
  if (!parsed.success) return [];
  const area = parsed.data;
  return area.type === "polygon" ? [{ type: "polygon", polygon: JSON.parse(area.polygon) }] : [area];
}

function ruleOf(row: typeof deliveryRule.$inferSelect | undefined): DeliveryRule | null {
  if (!row) return null;
  try {
    return toDeliveryRule(row);
  } catch {
    // As with areas: a broken row only means the fee isn't known.
    return null;
  }
}

function toRate(
  own: Pick<typeof product.$inferSelect, "id" | "type" | "name">,
  row: typeof productRate.$inferSelect,
): DirectoryRate[] {
  if (!isLocalDate(row.confirmedAt)) return [];
  return [
    {
      type: own.type,
      name: own.name,
      confirmedAt: row.confirmedAt,
      product: {
        id: own.id,
        prices: { weekday: row.weekday, weekend: row.weekend ?? undefined, holiday: row.holiday ?? undefined },
        extraDay: row.extraDay ?? undefined,
        minLengths: row.minDays ? [{ id: `min-${own.id}`, days: row.minDays }] : undefined,
      },
    },
  ];
}

function group<T extends { companyId: string }>(rows: T[]): (id: string) => T[] {
  const groups = Map.groupBy(rows, (row) => row.companyId);
  return (id) => groups.get(id) ?? [];
}

/**
 * Every public company. Hidden and removed ones are never read. For a product with a fresh confirmed
 * rate the "from" price comes from the rate.
 */
export async function readCompanies(db: Db, today: LocalDate = estonianDate()): Promise<DirectoryCompany[]> {
  // Joins rather than an id list: D1 allows only 100 bound parameters in a statement.
  const isPublic = notInArray(company.status, [...NON_PUBLIC_STATUSES]);
  const [companies, areas, rules, products, prices, photos, rates, extras] = await Promise.all([
    publicCompanies(db),
    db
      .select(getTableColumns(serviceArea))
      .from(serviceArea)
      .innerJoin(company, eq(company.id, serviceArea.companyId))
      .where(isPublic)
      .orderBy(asc(serviceArea.type), asc(serviceArea.id)),
    db
      .select(getTableColumns(deliveryRule))
      .from(deliveryRule)
      .innerJoin(company, eq(company.id, deliveryRule.companyId))
      .where(isPublic),
    db
      .select(getTableColumns(product))
      .from(product)
      .innerJoin(company, eq(company.id, product.companyId))
      .where(and(isPublic, eq(product.active, true)))
      .orderBy(asc(product.type), asc(product.name)),
    db
      .select(getTableColumns(publicPrice))
      .from(publicPrice)
      .innerJoin(company, eq(company.id, publicPrice.companyId))
      .where(isPublic)
      .orderBy(asc(publicPrice.amount), asc(publicPrice.id)),
    db
      .select({ id: companyPhoto.id, companyId: companyPhoto.companyId })
      .from(companyPhoto)
      .innerJoin(company, eq(company.id, companyPhoto.companyId))
      .where(isPublic)
      .orderBy(asc(companyPhoto.position), asc(companyPhoto.id)),
    db
      .select(getTableColumns(productRate))
      .from(productRate)
      .innerJoin(product, eq(product.id, productRate.productId))
      .innerJoin(company, eq(company.id, product.companyId))
      .where(and(isPublic, eq(company.status, "claimed"))),
    db
      .select(getTableColumns(extra))
      .from(extra)
      .innerJoin(company, eq(company.id, extra.companyId))
      .where(and(isPublic, eq(company.status, "claimed")))
      .orderBy(asc(extra.name), asc(extra.id)),
  ]);

  const areasOf = group(areas);
  const rulesOf = group(rules);
  const productsOf = group(products);
  const pricesOf = group(prices);
  const photosOf = group(photos);
  const extrasOf = group(extras);
  const rateOf = new Map(rates.map((rate) => [rate.productId, rate]));

  return companies.map((row) => {
    const own = productsOf(row.id);
    const [photo] = photosOf(row.id);
    const productTypes = new Map(own.map((p) => [p.id, p.type]));
    // Only claimed companies have rates here; withdrawn products are not among `own`.
    const confirmed = own.flatMap((p) => {
      const rate = rateOf.get(p.id);
      return rate ? toRate(p, rate) : [];
    });
    const pricing: DirectoryPricing | undefined = confirmed.length
      ? {
          rates: confirmed,
          extras: extrasOf(row.id).map(({ id, name, priceType, price, mandatory }) => ({
            id,
            name,
            priceType,
            price,
            mandatory,
          })),
          deliveryRule: ruleOf(rulesOf(row.id)[0]),
        }
      : undefined;
    const fresh = confirmed.filter((rate) => isFresh(rate.confirmedAt, today));
    const replaced = new Set(fresh.map((rate) => rate.product.id));
    return {
      slug: row.slug,
      name: row.name,
      description: row.description ?? undefined,
      address: row.address ?? undefined,
      base: { lat: row.lat, lng: row.lng },
      serviceAreas: areasOf(row.id).flatMap(toServiceArea),
      selfPickup: rulesOf(row.id)[0]?.selfPickup ?? false,
      products: own.map((p) => ({ type: p.type, name: p.name, capacityPersons: p.capacityPersons ?? undefined })),
      priceStatus: row.priceStatus,
      pricing,
      prices: pricesOf(row.id).flatMap(({ productId, amount, sourceUrl, checkedAt }) => {
        // A company-wide price could undercut what was confirmed, so it gives way too.
        if (productId === null ? fresh.length > 0 : replaced.has(productId)) return [];
        const productType = productId === null ? undefined : productTypes.get(productId);
        // The price of a withdrawn product is no longer offered.
        if (productId !== null && !productType) return [];
        if (!isLocalDate(checkedAt)) return [];
        return [{ productType, amount, source: sourceUrl, checkedAt }];
      }).concat(
        fresh.map((rate) => ({
          productType: rate.type,
          amount: fromPrice(rate.product, pricing!.extras, today),
          source: companySource(row.slug),
          checkedAt: rate.confirmedAt,
        })),
      ),
      verified: row.status === "claimed" || row.dataSource === "company",
      availabilityKnown: false,
      photo: photo && photoUrl(photo.id, "card"),
      lastCheckedAt: row.lastCheckedAt ?? undefined,
      websiteUrl: row.website ?? undefined,
      socialUrls: [row.facebook, row.instagram].filter((url) => url !== null),
      contacts: {
        website: Boolean(row.website),
        phone: Boolean(row.phone),
        email: Boolean(row.email),
        facebook: Boolean(row.facebook),
        instagram: Boolean(row.instagram),
      },
    };
  });
}

/** Text written for place pages, by place slug. */
export async function readPlaceContent(db: Db): Promise<Record<string, string>> {
  const rows = await db.select({ slug: place.slug, content: place.contentMd }).from(place);
  return Object.fromEntries(rows.flatMap(({ slug, content }) => (content?.trim() ? [[slug, content]] : [])));
}
