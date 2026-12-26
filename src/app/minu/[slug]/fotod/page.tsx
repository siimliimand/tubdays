import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HEADING, HINT, SUBHEADING } from "@/components/admin/styles";
import { PhotoList } from "@/components/photos/PhotoList";
import { PhotoUploader } from "@/components/photos/PhotoUploader";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import { MAX_PHOTOS } from "@/lib/photos/files";
import { listPhotos } from "@/lib/photos/store";
import { deleteCompanyPhoto, moveCompanyPhoto } from "./actions";

export const metadata: Metadata = { title: t("photo.title") };
export const instant = false;

export default async function PhotosPage({ params }: { params: Promise<{ slug: string }> }) {
  const { access } = await requireCompany((await params).slug);
  const dashboard = `/minu/${encodeURIComponent(access.slug)}`;
  // The dashboard says why nothing can be changed, or asks for the terms.
  if (!access.editable) redirect(dashboard);
  const ids = (await listPhotos(accountDb(), access.id)).map((photo) => photo.id);

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={dashboard} prefetch={false} className="text-sm underline">
          {t("photo.back")}
        </Link>
        <h1 className={HEADING}>{t("photo.title")}</h1>
        <p className={HINT}>{message("photo.intro", { max: MAX_PHOTOS })}</p>
      </header>
      {ids.length === 0 ? (
        <p>{t("photo.empty")}</p>
      ) : (
        <PhotoList
          ids={ids}
          move={moveCompanyPhoto}
          remove={deleteCompanyPhoto}
          hidden={<input type="hidden" name="slug" value={access.slug} />}
        />
      )}
      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("photo.upload.heading")}</h2>
        <PhotoUploader url={`${dashboard}/fotod/upload`} free={MAX_PHOTOS - ids.length} />
      </section>
    </>
  );
}
