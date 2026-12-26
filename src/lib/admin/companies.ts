/** Admin writes. Callers check access first and revalidate the directory cache afterwards. */
import { and, eq, inArray, ne } from "drizzle-orm";
import type { createDb } from "@/lib/db/client";
import { company, deliveryRule, outreach, product, publicPrice, serviceArea } from "@/lib/db/schema";
import { NON_PUBLIC_STATUSES } from "@/lib/db/validation";
import { t, type MessageKey } from "@/lib/i18n";
import type { DetailsInput, FieldErrors, OfferInput, OutreachInput, PriceInput } from "./forms";
import { getCompanyDetail, type CompanyStatus } from "./queries";

/** The D1 database itself, because `batch` writes several statements as one transaction. */
type AdminDb = ReturnType<typeof createDb>;

export type WriteResult = { ok: true } | { ok: false; errors: FieldErrors };

const failed = (field: string, message: MessageKey): WriteResult => ({ ok: false, errors: { [field]: t(message) } });
const notFoundResult = () => failed("form", "admin.error.companyMissing");

export async function saveDetails(db: AdminDb, id: string, input: DetailsInput, now = new Date()): Promise<WriteResult> {
  const [existing] = await db.select().from(company).where(eq(company.id, id));
  if (!existing) return notFoundResult();
  const { previousStatus, ...values } = input;
  if (previousStatus !== existing.status) return failed("form", "admin.error.outOfDate");

  // Hiding and removing need their confirmation, so this form can only keep such a status.
  const notPublic = (NON_PUBLIC_STATUSES as readonly string[]).includes(input.status);
  if (notPublic && input.status !== existing.status) return failed("status", "admin.error.useConfirm");

  // A claimed company supplies its own data, which stops later imports overwriting it.
  // Taking the claim back hands the data back to the import.
  const dataSource =
    input.status === "claimed"
      ? "company"
      : existing.status === "claimed" && input.status === "unclaimed"
        ? "public"
        : existing.dataSource;

  await db
    .update(company)
    .set({ ...values, dataSource, updatedAt: now.toISOString() })
    .where(eq(company.id, id));
  return { ok: true };
}

/** Saves products, "from" prices, service areas and delivery together. */
export async function saveOffer(db: AdminDb, id: string, input: OfferInput, now = new Date()): Promise<WriteResult> {
  const detail = await getCompanyDetail(db, id);
  if (!detail) return notFoundResult();

  const known = new Set(detail.products.map((p) => p.id));
  if (input.products.some((p) => p.id && !known.has(p.id))) return failed("form", "admin.error.outOfDate");

  const products = input.products.map((p) => ({ ...p, isNew: !p.id, id: p.id ?? crypto.randomUUID() }));
  const edited = new Set(products.map((p) => p.id));
  const untouchedPrices = detail.prices.filter((p) => p.productId && !edited.has(p.productId));
  const hasPrice = Boolean(input.price) || products.some((p) => p.active && p.price) || untouchedPrices.length > 0;
  const { priceStatus, status, dataSource } = detail.company;

  const statements = [];
  for (const { id: productId, isNew, type, name, capacityPersons, active } of products) {
    const values = { type, name, capacityPersons, active };
    statements.push(
      isNew
        ? db.insert(product).values({ id: productId, companyId: id, ...values })
        : db.update(product).set(values).where(eq(product.id, productId)),
    );
  }

  /** Leaves exactly `next` as the price of a product, or of the company when `productId` is null. */
  const replacePrice = (productId: string | null, next: PriceInput | null) => {
    const [first, ...others] = detail.prices.filter((p) => p.productId === productId);
    const gone = [...(next || !first ? [] : [first]), ...others].map((p) => p.id);
    if (gone.length) statements.push(db.delete(publicPrice).where(inArray(publicPrice.id, gone)));
    if (!next) return;
    statements.push(
      first
        ? db.update(publicPrice).set(next).where(eq(publicPrice.id, first.id))
        : db.insert(publicPrice).values({ companyId: id, productId, ...next }),
    );
  };
  // An inactive product has no price, as after an import.
  for (const p of products) replacePrice(p.id, p.active ? p.price : null);
  replacePrice(null, input.price);

  statements.push(db.delete(serviceArea).where(and(eq(serviceArea.companyId, id), ne(serviceArea.type, "polygon"))));
  for (const area of input.areas) statements.push(db.insert(serviceArea).values({ companyId: id, ...area }));

  if (input.delivery) {
    statements.push(
      db
        .insert(deliveryRule)
        .values({ companyId: id, ...input.delivery })
        .onConflictDoUpdate({ target: deliveryRule.companyId, set: input.delivery }),
    );
  } else {
    statements.push(db.delete(deliveryRule).where(eq(deliveryRule.companyId, id)));
  }

  await db.batch([
    db
      .update(company)
      .set({
        // Confirmed and bookable prices come from somewhere else; public prices don't change that.
        priceStatus:
          priceStatus === "confirmed" || priceStatus === "bookable" ? priceStatus : hasPrice ? "public_from" : "none",
        dataSource: status === "claimed" ? "company" : dataSource,
        updatedAt: now.toISOString(),
      })
      .where(eq(company.id, id)),
    ...statements,
  ]);
  return { ok: true };
}

/** Takes a company off the public pages. Nothing is deleted, so an import can't bring it back. */
export async function withdrawCompany(
  db: AdminDb,
  id: string,
  status: Extract<CompanyStatus, "hidden" | "removed">,
  now = new Date(),
): Promise<WriteResult> {
  const [existing] = await db.select({ status: company.status }).from(company).where(eq(company.id, id));
  if (!existing) return notFoundResult();
  // "Hidden" would let imports update a company that asked to be removed.
  if (existing.status === "removed" && status === "hidden") return failed("form", "admin.error.alreadyRemoved");

  await db.update(company).set({ status, updatedAt: now.toISOString() }).where(eq(company.id, id));
  return { ok: true };
}

export async function saveOutreach(db: AdminDb, id: string, input: OutreachInput): Promise<WriteResult> {
  const [existing] = await db.select({ id: company.id }).from(company).where(eq(company.id, id));
  if (!existing) return notFoundResult();
  await db
    .insert(outreach)
    .values({ companyId: id, ...input })
    .onConflictDoUpdate({ target: outreach.companyId, set: input });
  return { ok: true };
}
