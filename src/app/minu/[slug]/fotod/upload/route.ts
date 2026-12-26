/**
 * Photo upload. A route handler, because a server action's body may not exceed 1 MB; it therefore
 * does itself what an action gets for free: same origin, session, company link and accepted terms.
 */
import { revalidateTag } from "next/cache";
import { accountDb } from "@/lib/account/db";
import { currentUser } from "@/lib/account/session";
import { companyAccess } from "@/lib/account/users";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { getBinding } from "@/lib/env";
import { MAX_BYTES } from "@/lib/photos/files";
import { addPhoto } from "@/lib/photos/store";
import type { UploadError } from "@/lib/photos/upload";

/** Room for the multipart headers and the other field. */
const MAX_REQUEST_BYTES = MAX_BYTES + 64 * 1024;

const refuse = (error: UploadError, status: number) => Response.json({ error }, { status });

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  // Browsers send `Origin` with every POST, so a form on another site can't use the visitor's session.
  if (request.headers.get("origin") !== new URL(request.url).origin) return refuse("forbidden", 403);
  const user = await currentUser();
  if (!user) return refuse("login", 401);
  const db = accountDb();
  const access = await companyAccess(db, user.id, (await params).slug);
  if (!access) return refuse("forbidden", 404);
  if (!access.editable) return refuse("forbidden", 403);

  // Refused before it is read into memory.
  if (Number(request.headers.get("content-length")) > MAX_REQUEST_BYTES) return refuse("size", 413);
  const form = await request.formData().catch(() => null);
  if (!form?.has("rights")) return refuse("rights", 400);
  const file = form.get("file");
  if (!(file instanceof File)) return refuse("type", 400);
  if (file.size > MAX_BYTES) return refuse("size", 413);

  const stores = { db, files: getBinding("FILES"), images: getBinding("IMAGES") };
  const result = await addPhoto(stores, access.id, user.id, new Uint8Array(await file.arrayBuffer()));
  if (!result.ok) return refuse(result.reason, result.reason === "count" ? 409 : 400);
  revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });
  return Response.json({ id: result.id }, { status: 201 });
}
