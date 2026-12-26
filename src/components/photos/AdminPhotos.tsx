import { HINT, SUBHEADING } from "@/components/admin/styles";
import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";
import { removePhotoAsAdmin } from "@/lib/photos/admin-actions";
import { listPhotos } from "@/lib/photos/store";
import { PhotoList } from "./PhotoList";

/** A company's photos on its admin page, which has already checked that the visitor is the admin. */
export async function AdminPhotos({ companyId }: { companyId: string }) {
  const ids = (await listPhotos(createDb(getBinding("DB")), companyId)).map((photo) => photo.id);
  return (
    <section className="flex flex-col gap-3">
      <h2 className={SUBHEADING}>{t("photo.admin.heading")}</h2>
      <p className={HINT}>{t(ids.length ? "photo.admin.hidden" : "photo.admin.empty")}</p>
      <PhotoList ids={ids} remove={removePhotoAsAdmin} hidden={<input type="hidden" name="id" value={companyId} />} />
    </section>
  );
}
