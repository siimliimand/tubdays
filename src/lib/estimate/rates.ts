/**
 * The confirmed day prices and extras a claimed company enters. Callers have checked that the company
 * is editable by this user, and expire the directory cache afterwards.
 */
import { asc, eq, getTableColumns, inArray } from "drizzle-orm";
import type { AccountDb } from "@/lib/account/db";
import { shownPrices } from "@/lib/account/completeness";
import type { Parsed } from "@/lib/admin/forms";
import type { CompanyDetail } from "@/lib/admin/queries";
import { parseMoney } from "@/lib/db/import/parse";
import { company, companyAudit, extra, product, productRate } from "@/lib/db/schema";
import { EXTRA_PRICE_TYPES } from "@/lib/db/validation";
import { t, type MessageKey } from "@/lib/i18n";
import type { LocalDate } from "@/lib/pricing";
import { MAX_RENTAL_DAYS } from "./calculate";

export const MAX_EXTRAS = 20;
export const NEW_EXTRA_ROWS = 2;
/** 100 000 €: far above any real price, and keeps totals safe integers. */
const MAX_AMOUNT = 10_000_000;

export type RateInput = Omit<typeof productRate.$inferInsert, "confirmedAt">;
export type ExtraInput = Omit<typeof extra.$inferInsert, "companyId">;
export interface RatesInput {
  rates: RateInput[];
  extras: ExtraInput[];
}

/** The ids of a company's products, as a subquery. */
export const ratedProducts = (db: AccountDb, companyId: string) =>
  db.select({ id: product.id }).from(product).where(eq(product.companyId, companyId));

export async function readRates(db: AccountDb, companyId: string) {
  const [rates, extras] = await Promise.all([
    db
      .select({ ...getTableColumns(productRate), active: product.active })
      .from(productRate)
      .innerJoin(product, eq(product.id, productRate.productId))
      .where(eq(product.companyId, companyId)),
    db.select().from(extra).where(eq(extra.companyId, companyId)).orderBy(asc(extra.name), asc(extra.id)),
  ]);
  return { rates, extras };
}

/**
 * Only the company's active products are read, so a request can't price anyone else's. Extra ids
 * other than the `stored` ones are replaced.
 */
export function parseRates(
  form: FormData,
  products: CompanyDetail["products"],
  stored: readonly { id: string }[],
): Parsed<RatesInput> {
  const errors: Record<string, string> = {};
  const fail = (name: string, message: MessageKey) => {
    errors[name] ??= t(message);
  };
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const money = (name: string): number | null => {
    if (!text(name)) return null;
    const cents = parseMoney(text(name));
    if (!cents || cents > MAX_AMOUNT) fail(name, "estimate.error.price");
    return cents ?? null;
  };

  const rates: RateInput[] = [];
  for (const { id, active } of products) {
    if (!active) continue;
    const field = (name: string) => `rate.${id}.${name}`;
    const [weekday, weekend, holiday, extraDay] = ["weekday", "weekend", "holiday", "extraDay"].map((name) =>
      money(field(name)),
    );
    const days = text(field("minDays"));
    const minDays = days ? Number(days) : null;
    if (days && !(/^\d+$/.test(days) && minDays! >= 1 && minDays! <= MAX_RENTAL_DAYS)) {
      fail(field("minDays"), "estimate.error.minDays");
    }
    if (weekday === null) {
      if (weekend !== null || holiday !== null || extraDay !== null || days) {
        fail(field("weekday"), "estimate.error.weekday");
      }
      continue;
    }
    rates.push({ productId: id, weekday, weekend, holiday, extraDay, minDays });
  }

  const known = new Set(stored.map((row) => row.id));
  const extras: ExtraInput[] = [];
  const rows = Math.min(Number(form.get("extras")) || 0, MAX_EXTRAS + NEW_EXTRA_ROWS);
  for (let i = 0; i < rows; i++) {
    const field = (name: string) => `extra.${i}.${name}`;
    const name = text(field("name"));
    // An emptied row removes the extra.
    if (!name && !text(field("price"))) continue;
    if (!name || name.length > 100) fail(field("name"), "estimate.error.extraName");
    const price = money(field("price"));
    if (price === null) fail(field("price"), "estimate.error.price");
    const priceType = EXTRA_PRICE_TYPES.find((type) => type === text(field("type")));
    if (!priceType) fail(field("type"), "admin.error.choice");
    const id = text(field("id"));
    extras.push({
      // `delete` so that a repeated id can't be used twice.
      id: known.delete(id) ? id : crypto.randomUUID(),
      name,
      priceType: priceType!,
      price: price!,
      mandatory: form.has(field("mandatory")),
    });
  }
  if (extras.length > MAX_EXTRAS) fail("extras", "estimate.error.tooMany");
  if (rates.length && !form.has("confirm")) fail("confirm", "estimate.error.confirm");

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { rates, extras } };
}

/** Leaves exactly `input` as the company's rates and extras, confirmed today. */
export async function saveRates(
  db: AccountDb,
  detail: CompanyDetail,
  userId: string,
  { rates, extras }: RatesInput,
  today: LocalDate,
  now = new Date(),
) {
  const { id, priceStatus } = detail.company;
  const previous = await readRates(db, id);
  const withoutRates =
    priceStatus !== "confirmed" ? priceStatus : shownPrices(detail).length ? "public_from" : "none";
  await db.batch([
    db
      .update(company)
      .set({
        priceStatus: priceStatus === "bookable" ? priceStatus : rates.length ? "confirmed" : withoutRates,
        lastCheckedAt: today,
        updatedAt: now.toISOString(),
      })
      .where(eq(company.id, id)),
    db.delete(productRate).where(inArray(productRate.productId, ratedProducts(db, id))),
    db.delete(extra).where(eq(extra.companyId, id)),
    // One statement per row, as D1 allows only 100 bound parameters in one.
    ...rates.map((rate) => db.insert(productRate).values({ ...rate, confirmedAt: today })),
    ...extras.map((row) => db.insert(extra).values({ ...row, companyId: id })),
    db
      .insert(companyAudit)
      .values({ companyId: id, userId, action: "rates", previous, createdAt: now.toISOString() }),
  ]);
}
