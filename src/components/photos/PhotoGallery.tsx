import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";
import { listPublicPhotos } from "@/lib/photos/store";
import { PhotoGrid } from "./PhotoGrid";

/** The photos on a company page. Read on every request, so a deleted one is gone at once. */
export async function PhotoGallery({ slug }: { slug: string }) {
  const photos = await listPublicPhotos(createDb(getBinding("DB")), slug);
  return <PhotoGrid name={photos[0]?.name ?? ""} ids={photos.map((photo) => photo.id)} />;
}
