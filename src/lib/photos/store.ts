/**
 * Photos in D1 and R2. Callers have checked who is asking, and expire the directory cache afterwards.
 * A row and its two files live together: the row is written last and deleted first, so a page never
 * names a file that isn't there, and whatever is left over is taken by the daily cleanup.
 */
import { and, asc, eq, notInArray, sql } from "drizzle-orm";
import type { AccountDb } from "@/lib/account/db";
import type { Db } from "@/lib/db/client";
import { company, companyPhoto } from "@/lib/db/schema";
import { NON_PUBLIC_STATUSES } from "@/lib/db/validation";
import { checkFile, MAX_PHOTOS, PHOTO_SIZES, photoKey, WIDTHS, type FileRefusal, type PhotoSize } from "./files";
import { stripWebpMetadata } from "./webp";

export interface Stores {
  db: Db;
  files: R2Bucket;
  images: ImagesBinding;
}

export type AddResult = { ok: true; id: string } | { ok: false; reason: FileRefusal | "count" | "unreadable" };

/** In the order pages show them. */
export function listPhotos(db: Db, companyId: string) {
  return db
    .select({ id: companyPhoto.id })
    .from(companyPhoto)
    .where(eq(companyPhoto.companyId, companyId))
    .orderBy(asc(companyPhoto.position), asc(companyPhoto.id));
}

/** The photos of a company that visitors may see. */
export function listPublicPhotos(db: Db, slug: string) {
  return db
    .select({ id: companyPhoto.id, name: company.name })
    .from(companyPhoto)
    .innerJoin(company, eq(company.id, companyPhoto.companyId))
    .where(and(eq(company.slug, slug), notInArray(company.status, [...NON_PUBLIC_STATUSES])))
    .orderBy(asc(companyPhoto.position), asc(companyPhoto.id));
}

export async function findPublicPhoto(db: Db, id: string) {
  const [photo] = await db
    .select({ companyId: companyPhoto.companyId })
    .from(companyPhoto)
    .innerJoin(company, eq(company.id, companyPhoto.companyId))
    .where(and(eq(companyPhoto.id, id), notInArray(company.status, [...NON_PUBLIC_STATUSES])));
  return photo ?? null;
}

/** One picture scaled to a stored width, without metadata. */
async function resize(images: ImagesBinding, bytes: Uint8Array<ArrayBuffer>, size: PhotoSize) {
  const result = await images
    .input(new Blob([bytes]).stream())
    .transform({ width: WIDTHS[size], fit: "scale-down" })
    .output({ format: "image/webp", quality: 80, anim: false });
  return stripWebpMetadata(new Uint8Array(await result.response().arrayBuffer()));
}

export async function addPhoto(
  { db, files, images }: Stores,
  companyId: string,
  userId: string,
  bytes: Uint8Array<ArrayBuffer>,
  now = new Date(),
): Promise<AddResult> {
  const refusal = checkFile(bytes);
  if (refusal) return { ok: false, reason: refusal };
  // Checked again when the row is written; this one saves the work.
  if ((await listPhotos(db, companyId)).length >= MAX_PHOTOS) return { ok: false, reason: "count" };

  let resized: [PhotoSize, Uint8Array<ArrayBuffer>][];
  try {
    resized = await Promise.all(PHOTO_SIZES.map(async (size) => [size, await resize(images, bytes, size)] as const));
  } catch (error) {
    console.error("Photo could not be processed", error);
    return { ok: false, reason: "unreadable" };
  }

  const id = crypto.randomUUID();
  const keys = PHOTO_SIZES.map((size) => photoKey(companyId, id, size));
  await Promise.all(
    resized.map(([size, data]) =>
      files.put(photoKey(companyId, id, size), data, { httpMetadata: { contentType: "image/webp" } }),
    ),
  );

  // One statement, so two uploads at the same moment can't both take the last place.
  const total = resized.reduce((sum, [, data]) => sum + data.byteLength, 0);
  const instant = now.toISOString();
  const inserted = await db.run(sql`
    insert into ${companyPhoto} (id, company_id, position, size, uploaded_by, rights_confirmed_at, created_at)
    select ${id}, ${companyId}, coalesce(max(position) + 1, 0), ${total}, ${userId}, ${instant}, ${instant}
    from ${companyPhoto} where company_id = ${companyId}
    having count(*) < ${MAX_PHOTOS}
  `);
  if (!inserted.meta.changes) {
    await files.delete(keys);
    return { ok: false, reason: "count" };
  }
  return { ok: true, id };
}

/** `false` when the company has no such photo. */
export async function deletePhoto({ db, files }: Pick<Stores, "db" | "files">, companyId: string, id: string) {
  const deleted = await db
    .delete(companyPhoto)
    .where(and(eq(companyPhoto.id, id), eq(companyPhoto.companyId, companyId)))
    .returning({ id: companyPhoto.id });
  if (!deleted.length) return false;
  await files.delete(PHOTO_SIZES.map((size) => photoKey(companyId, id, size)));
  return true;
}

/** Moves a photo one place towards the start or the end. */
export async function movePhoto(db: AccountDb, companyId: string, id: string, step: -1 | 1) {
  const ids = (await listPhotos(db, companyId)).map((photo) => photo.id);
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  const [first, ...rest] = ids.map((photoId, position) =>
    db.update(companyPhoto).set({ position }).where(eq(companyPhoto.id, photoId)),
  );
  await db.batch([first, ...rest]);
}
