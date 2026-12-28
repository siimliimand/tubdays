/**
 * A company's own booking setup. Callers have checked that the user may edit the company; every write
 * here also names the company, so an id of another one changes nothing.
 */
import { and, asc, eq, gt, inArray, lt } from "drizzle-orm";
import type { AccountDb } from "@/lib/account/db";
import { asInstant, type Interval } from "@/lib/availability";
import {
  block,
  bookingSettings,
  calendarFeed,
  company,
  companyAudit,
  product,
  productBuffer,
  unit,
} from "@/lib/db/schema";
import type { BlockInput, SettingsInput, UnitsInput } from "./forms";
import { bookingReady } from "./ready";
import type { MissingPart } from "./types";

/** The ids of a company's products and units, as subqueries: D1 allows only 100 bound parameters. */
const productIds = (db: AccountDb, companyId: string) =>
  db.select({ id: product.id }).from(product).where(eq(product.companyId, companyId));
const unitIds = (db: AccountDb, companyId: string) =>
  db.select({ id: unit.id }).from(unit).where(inArray(unit.productId, productIds(db, companyId)));

const audit = (db: AccountDb, companyId: string, userId: string, action: string, previous: unknown, now: Date) =>
  db.insert(companyAudit).values({ companyId, userId, action, previous, createdAt: now.toISOString() });

/** The company's products with their buffers, and all units, also inactive ones. */
export async function readInventory(db: AccountDb, companyId: string) {
  const [products, units] = await Promise.all([
    db
      .select({
        id: product.id,
        type: product.type,
        name: product.name,
        active: product.active,
        beforeHours: productBuffer.beforeHours,
        afterHours: productBuffer.afterHours,
      })
      .from(product)
      .leftJoin(productBuffer, eq(productBuffer.productId, product.id))
      .where(eq(product.companyId, companyId))
      .orderBy(asc(product.name), asc(product.id)),
    db
      .select({
        id: unit.id,
        productId: unit.productId,
        name: unit.name,
        sortOrder: unit.sortOrder,
        active: unit.active,
      })
      .from(unit)
      .innerJoin(product, eq(product.id, unit.productId))
      .where(eq(product.companyId, companyId))
      .orderBy(asc(unit.sortOrder), asc(unit.id)),
  ]);
  return { products, units };
}

export type Inventory = Awaited<ReturnType<typeof readInventory>>;

export async function saveUnits(
  db: AccountDb,
  companyId: string,
  userId: string,
  { changed, added, buffers }: UnitsInput,
  now = new Date(),
) {
  const previous = await readInventory(db, companyId);
  let sortOrder = Math.max(0, ...previous.units.map((u) => u.sortOrder));
  const own = inArray(unit.productId, productIds(db, companyId));
  // One statement per row, as D1 allows only 100 bound parameters in one.
  await db.batch([
    audit(db, companyId, userId, "units", previous, now),
    ...changed.map(({ id, name, active }) => db.update(unit).set({ name, active }).where(and(eq(unit.id, id), own))),
    ...added.map((row) => db.insert(unit).values({ ...row, sortOrder: ++sortOrder })),
    ...buffers.map(({ productId, ...hours }) =>
      db
        .insert(productBuffer)
        .values({ productId, ...hours })
        .onConflictDoUpdate({ target: productBuffer.productId, set: hours }),
    ),
  ]);
  await assignOnlyCalendar(db, companyId);
}

/**
 * With one tub and one calendar there is nothing to choose. Without this, adding the unit would make
 * the company's public availability unknown until it assigned the calendar by hand.
 */
async function assignOnlyCalendar(db: AccountDb, companyId: string) {
  const { products, units } = await readInventory(db, companyId);
  const active = units.filter((u) => u.active && products.some((p) => p.id === u.productId && p.active));
  const feeds = await db
    .select({ id: calendarFeed.id, unitId: calendarFeed.unitId, productType: calendarFeed.productType })
    .from(calendarFeed)
    .where(eq(calendarFeed.companyId, companyId));
  if (active.length !== 1 || feeds.length !== 1 || feeds[0].unitId !== null) return;
  const type = products.find((p) => p.id === active[0].productId)!.type;
  if (feeds[0].productType !== null && feeds[0].productType !== type) return;
  await db.update(calendarFeed).set({ unitId: active[0].id }).where(eq(calendarFeed.id, feeds[0].id));
}

export async function readSettings(db: AccountDb, companyId: string) {
  const [found] = await db.select().from(bookingSettings).where(eq(bookingSettings.companyId, companyId));
  return found ?? null;
}

const upsertSettings = (
  db: AccountDb,
  companyId: string,
  values: Partial<typeof bookingSettings.$inferInsert>,
  now: Date,
) => {
  const set = { ...values, updatedAt: now.toISOString() };
  return db
    .insert(bookingSettings)
    .values({ companyId, ...set })
    .onConflictDoUpdate({ target: bookingSettings.companyId, set });
};

export async function saveSettings(
  db: AccountDb,
  companyId: string,
  userId: string,
  input: SettingsInput,
  now = new Date(),
) {
  const previous = await readSettings(db, companyId);
  await db.batch([
    upsertSettings(db, companyId, input, now),
    audit(db, companyId, userId, "booking_settings", previous, now),
  ]);
}

/** The company's switch. It can be turned off at any time, and on only when nothing is missing. */
export async function setEnabled(
  db: AccountDb,
  companyId: string,
  userId: string,
  enabled: boolean,
  now = new Date(),
): Promise<{ ok: true } | { ok: false; missing: MissingPart[] }> {
  const state = await bookingReady(db, companyId, now);
  if (enabled && state.missing.length) return { ok: false, missing: state.missing };
  await db.batch([
    upsertSettings(db, companyId, { enabled }, now),
    audit(db, companyId, userId, "booking_switch", { enabled: state.enabled }, now),
  ]);
  return { ok: true };
}

/** The admin's pilot switch. False when there is no such company. */
export async function setAllowed(db: AccountDb, companyId: string, allowed: boolean, now = new Date()) {
  const [found] = await db.select({ id: company.id }).from(company).where(eq(company.id, companyId));
  if (!found) return false;
  await upsertSettings(db, companyId, { allowed }, now);
  return true;
}

/** False when the unit is not the company's. */
export async function addBlock(db: AccountDb, companyId: string, unitId: string, input: BlockInput) {
  const [found] = await db
    .select({ id: unit.id })
    .from(unit)
    .where(and(eq(unit.id, unitId), inArray(unit.productId, productIds(db, companyId))));
  if (!found) return false;
  await db.insert(block).values({ unitId, ...input });
  return true;
}

export async function removeBlock(db: AccountDb, companyId: string, blockId: string) {
  const removed = await db
    .delete(block)
    .where(and(eq(block.id, blockId), inArray(block.unitId, unitIds(db, companyId))))
    .returning({ id: block.id });
  return removed.length > 0;
}

/** The blocks of a unit that touch `interval`, with their notes. */
export async function listBlocks(db: AccountDb, companyId: string, unitId: string, interval: Interval) {
  const rows = await db
    .select({ id: block.id, start: block.start, end: block.end, note: block.note })
    .from(block)
    .where(
      and(
        eq(block.unitId, unitId),
        inArray(block.unitId, unitIds(db, companyId)),
        lt(block.start, interval.end),
        gt(block.end, interval.start),
      ),
    )
    .orderBy(asc(block.start), asc(block.id));
  return rows.map((row) => ({ ...row, start: asInstant(row.start), end: asInstant(row.end) }));
}
