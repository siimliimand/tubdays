/** Blocks may name a person, so old ones are deleted. A daily job. */
import { lt } from "drizzle-orm";
import { block } from "@/lib/db/schema";
import type { Db } from "@/lib/db/client";

export const BLOCK_KEEP_MONTHS = 12;

export async function purgeOldBlocks(db: Db, now: Date): Promise<void> {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - BLOCK_KEEP_MONTHS);
  await db.delete(block).where(lt(block.end, cutoff.getTime()));
}
