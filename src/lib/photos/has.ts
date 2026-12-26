import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { companyPhoto } from "@/lib/db/schema";

export async function hasPhoto(db: Db, companyId: string): Promise<boolean> {
  const rows = await db.select({ id: companyPhoto.id }).from(companyPhoto).where(eq(companyPhoto.companyId, companyId)).limit(1);
  return rows.length > 0;
}
