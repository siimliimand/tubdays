import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";
import { isPhotoSize, photoKey } from "@/lib/photos/files";
import { findPublicPhoto } from "@/lib/photos/store";

/** A day, so a deleted or hidden photo doesn't live on in browsers for long. */
const CACHE = "public, max-age=86400";

/** Served only while the photo's row exists and its company is public. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string; size: string }> }) {
  const { id, size } = await params;
  if (!isPhotoSize(size)) return notFound();
  const photo = await findPublicPhoto(createDb(getBinding("DB")), id);
  if (!photo) return notFound();
  const object = await getBinding("FILES").get(photoKey(photo.companyId, id, size), { onlyIf: request.headers });
  if (!object) return notFound();

  const headers = new Headers({
    "Content-Type": "image/webp",
    "Cache-Control": CACHE,
    ETag: object.httpEtag,
    "X-Content-Type-Options": "nosniff",
  });
  // Without a body the browser's copy is current.
  return "body" in object ? new Response(object.body, { headers }) : new Response(null, { status: 304, headers });
}

const notFound = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
