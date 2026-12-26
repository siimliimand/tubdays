/** Uncached directory queries and row mapping. Pages use the cached reads in `./index`. */
import { and, asc, eq, getTableColumns, notInArray } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { publicCompanies } from "@/lib/db/queries";
import { company, companyPhoto, deliveryRule, place, product, publicPrice, serviceArea } from "@/lib/db/schema";
import { NON_PUBLIC_STATUSES, serviceAreaSchema } from "@/lib/db/validation";
import type { ServiceArea } from "@/lib/geo";
import { photoUrl } from "@/lib/photos/files";
import { isLocalDate } from "@/lib/pricing";
import type { DirectoryCompany } from "./types";

function toServiceArea(row: typeof serviceArea.$inferSelect): ServiceArea[] {
  const parsed = serviceAreaSchema.safeParse(row);
  // A broken row must not take the whole directory down.
  if (!parsed.success) return [];
  const area = parsed.data;
  return area.type === "polygon" ? [{ type: "polygon", polygon: JSON.parse(area.polygon) }] : [area];
}

function group<T extends { companyId: string }>(rows: T[]): (id: string) => T[] {
  const groups = Map.groupBy(rows, (row) => row.companyId);
  return (id) => groups.get(id) ?? [];
}

/** Every public company. Hidden and removed ones are never read. */
export async function readCompanies(db: Db): Promise<DirectoryCompany[]> {
  // Joins rather than an id list: D1 allows only 100 bound parameters in a statement.
  const isPublic = notInArray(company.status, [...NON_PUBLIC_STATUSES]);
  const [companies, areas, rules, products, prices, photos] = await Promise.all([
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
  ]);

  const areasOf = group(areas);
  const rulesOf = group(rules);
  const productsOf = group(products);
  const pricesOf = group(prices);
  const photosOf = group(photos);

  return companies.map((row) => {
    const own = productsOf(row.id);
    const [photo] = photosOf(row.id);
    const productTypes = new Map(own.map((p) => [p.id, p.type]));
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
      prices: pricesOf(row.id).flatMap(({ productId, amount, sourceUrl, checkedAt }) => {
        const productType = productId === null ? undefined : productTypes.get(productId);
        // The price of a withdrawn product is no longer offered.
        if (productId !== null && !productType) return [];
        if (!isLocalDate(checkedAt)) return [];
        return [{ productType, amount, source: sourceUrl, checkedAt }];
      }),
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
