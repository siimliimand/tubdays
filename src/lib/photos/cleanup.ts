/** Deletes stored files that no row names: deleted companies, and uploads or deletions that failed halfway. */
import { createDb } from "@/lib/db/client";
import { companyPhoto } from "@/lib/db/schema";
import { photoIdOfKey, PHOTO_PREFIX } from "./files";

/** Younger objects may belong to an upload that hasn't written its row yet. */
const GRACE_MS = 24 * 60 * 60 * 1000;

export async function cleanupPhotos({ env, now }: { env: Cloudflare.Env; now: Date }): Promise<void> {
  const rows = await createDb(env.DB).select({ id: companyPhoto.id }).from(companyPhoto);
  const known = new Set(rows.map((row) => row.id));
  const orphans: string[] = [];
  let cursor: string | undefined;
  do {
    const page: R2Objects = await env.FILES.list({ prefix: PHOTO_PREFIX, cursor });
    for (const object of page.objects) {
      const id = photoIdOfKey(object.key);
      if (id && !known.has(id) && now.getTime() - object.uploaded.getTime() > GRACE_MS) orphans.push(object.key);
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  // R2 takes at most 1000 keys at a time.
  for (let at = 0; at < orphans.length; at += 1000) await env.FILES.delete(orphans.slice(at, at + 1000));
}
