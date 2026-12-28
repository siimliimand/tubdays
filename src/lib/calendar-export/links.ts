/**
 * A company's export links, one for the whole company and one per unit. Callers of the writes have
 * checked that the user may edit the company; every write here also names the company. A token is
 * returned once and never stored or logged.
 */
import { and, asc, eq, isNull } from "drizzle-orm";
import { randomToken, sha256 } from "@/lib/account/tokens";
import type { createDb, Db } from "@/lib/db/client";
import { calendarExport, company, product, unit } from "@/lib/db/schema";

const scopeOf = (companyId: string, unitId: string | null) =>
  and(
    eq(calendarExport.companyId, companyId),
    unitId === null ? isNull(calendarExport.unitId) : eq(calendarExport.unitId, unitId),
  );

export const companyUnits = (db: Db, companyId: string) =>
  db
    .select({ id: unit.id, name: unit.name, productName: product.name })
    .from(unit)
    .innerJoin(product, eq(product.id, unit.productId))
    .where(eq(product.companyId, companyId))
    .orderBy(asc(product.name), asc(unit.sortOrder), asc(unit.id));

export const listExports = (db: Db, companyId: string) =>
  db
    .select({
      id: calendarExport.id,
      unitId: calendarExport.unitId,
      createdAt: calendarExport.createdAt,
      lastFetchedAt: calendarExport.lastFetchedAt,
    })
    .from(calendarExport)
    .where(eq(calendarExport.companyId, companyId));

/** The new link's token; the scope's old link stops working. Null for a unit that is not the company's. */
export async function createExport(db: ReturnType<typeof createDb>, companyId: string, unitId: string | null, now: Date): Promise<string | null> {
  if (unitId !== null && !(await companyUnits(db, companyId)).some((own) => own.id === unitId)) return null;
  const token = randomToken();
  // One transaction, so that a scope never has two working links.
  await db.batch([
    db.delete(calendarExport).where(scopeOf(companyId, unitId)),
    db.insert(calendarExport).values({ companyId, unitId, tokenHash: await sha256(token), createdAt: now.toISOString() }),
  ]);
  return token;
}

/** False when the company has no such link. */
export async function revokeExport(db: Db, companyId: string, id: string): Promise<boolean> {
  const removed = await db
    .delete(calendarExport)
    .where(and(eq(calendarExport.id, id), eq(calendarExport.companyId, companyId)))
    .returning({ id: calendarExport.id });
  return removed.length > 0;
}

/** The link a token opens. Only a claimed company's links work. */
export async function findExport(db: Db, token: string) {
  const [found] = await db
    .select({
      id: calendarExport.id,
      companyId: calendarExport.companyId,
      unitId: calendarExport.unitId,
      slug: company.slug,
      companyName: company.name,
    })
    .from(calendarExport)
    .innerJoin(company, eq(company.id, calendarExport.companyId))
    .where(and(eq(calendarExport.tokenHash, await sha256(token)), eq(company.status, "claimed")));
  return found ?? null;
}

export type ExportLink = NonNullable<Awaited<ReturnType<typeof findExport>>>;

export const markFetched = (db: Db, id: string, now: Date) =>
  db.update(calendarExport).set({ lastFetchedAt: now.toISOString() }).where(eq(calendarExport.id, id));
