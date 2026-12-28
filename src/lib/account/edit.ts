/**
 * What a linked user changes. Callers have checked that the company is editable by this user, and
 * expire the directory cache afterwards. Each write records the values from before it.
 */
import { and, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { saveOffer, type WriteResult } from "@/lib/admin/companies";
import type { OfferInput } from "@/lib/admin/forms";
import type { CompanyDetail } from "@/lib/admin/queries";
import { company, companyAudit, companyUser, extra, productRate, publicPrice } from "@/lib/db/schema";
import { ratedProducts, readRates } from "@/lib/estimate/rates";
import type { LocalDate } from "@/lib/pricing";
import { shownPrices } from "./completeness";
import type { AccountDb } from "./db";
import { CONTACT_FIELDS, type ContactInput } from "./forms";
import { companySource } from "./source";
import { TERMS_VERSION } from "./terms";

const audit = (db: AccountDb, companyId: string, userId: string, action: string, previous: unknown, now: Date) =>
  db.insert(companyAudit).values({ companyId, userId, action, previous, createdAt: now.toISOString() });

const linkOf = (companyId: string, userId: string) =>
  and(eq(companyUser.companyId, companyId), eq(companyUser.userId, userId));

/** Whether the user accepted the terms as they are now. An older version still allows editing. */
export async function acceptedCurrentTerms(db: AccountDb, companyId: string, userId: string): Promise<boolean> {
  const link = await db
    .select({ termsVersion: companyUser.termsVersion })
    .from(companyUser)
    .where(linkOf(companyId, userId))
    .get();
  return link?.termsVersion === TERMS_VERSION;
}

export async function acceptTerms(db: AccountDb, companyId: string, userId: string, now = new Date()) {
  await db
    .update(companyUser)
    .set({ termsVersion: TERMS_VERSION, termsAcceptedAt: now.toISOString() })
    .where(
      and(
        linkOf(companyId, userId),
        or(isNull(companyUser.termsVersion), ne(companyUser.termsVersion, TERMS_VERSION)),
      ),
    );
}

export async function saveContacts(
  db: AccountDb,
  detail: CompanyDetail,
  userId: string,
  input: ContactInput,
  today: LocalDate,
  now = new Date(),
) {
  const { id } = detail.company;
  const previous = Object.fromEntries(CONTACT_FIELDS.map((field) => [field, detail.company[field]]));
  await db.batch([
    db
      .update(company)
      .set({ ...input, lastCheckedAt: today, updatedAt: now.toISOString() })
      .where(eq(company.id, id)),
    audit(db, id, userId, "details", previous, now),
  ]);
}

const offerOf = ({ products, prices, areas, delivery }: CompanyDetail) => ({ products, prices, areas, delivery });

export async function saveCompanyOffer(
  db: AccountDb,
  detail: CompanyDetail,
  userId: string,
  input: OfferInput,
  today: LocalDate,
  now = new Date(),
): Promise<WriteResult> {
  const { id } = detail.company;
  const result = await saveOffer(db, id, input, now);
  if (!result.ok) return result;
  await db.batch([
    db.update(company).set({ lastCheckedAt: today }).where(eq(company.id, id)),
    audit(db, id, userId, "offer", offerOf(detail), now),
  ]);
  return result;
}

/** "Still correct": the prices and rates visitors can be shown become checked today, by the company. */
export async function confirmPrices(
  db: AccountDb,
  detail: CompanyDetail,
  userId: string,
  today: LocalDate,
  now = new Date(),
) {
  const { id, slug } = detail.company;
  const ids = shownPrices(detail).map((price) => price.id);
  const { rates } = await readRates(db, id);
  if (!ids.length && !rates.length) return;
  await db.batch([
    db.update(company).set({ lastCheckedAt: today, updatedAt: now.toISOString() }).where(eq(company.id, id)),
    db
      .update(publicPrice)
      .set({ checkedAt: today, sourceUrl: companySource(slug) })
      .where(and(eq(publicPrice.companyId, id), inArray(publicPrice.id, ids))),
    // A subquery: D1 allows only 100 bound parameters in a statement.
    db.update(productRate).set({ confirmedAt: today }).where(inArray(productRate.productId, ratedProducts(db, id))),
    audit(db, id, userId, "confirm_prices", { prices: detail.prices, rates }, now),
  ]);
}

/** Removes every price, rate and extra, so the page asks visitors to ask for it. Takes effect at once. */
export async function hidePrices(db: AccountDb, detail: CompanyDetail, userId: string, now = new Date()) {
  const { id, priceStatus } = detail.company;
  const { rates, extras } = await readRates(db, id);
  await db.batch([
    db.delete(publicPrice).where(eq(publicPrice.companyId, id)),
    db.delete(productRate).where(inArray(productRate.productId, ratedProducts(db, id))),
    db.delete(extra).where(eq(extra.companyId, id)),
    db
      .update(company)
      .set({
        // Bookable prices come from somewhere else.
        priceStatus: priceStatus === "bookable" ? priceStatus : "none",
        updatedAt: now.toISOString(),
      })
      .where(eq(company.id, id)),
    audit(db, id, userId, "hide_prices", { prices: detail.prices, rates, extras }, now),
  ]);
}
