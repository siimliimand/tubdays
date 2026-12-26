import Link from "next/link";
import { t } from "@/lib/i18n";

/** The dashboard's way to the photo page. */
export function PhotoLink({ slug }: { slug: string }) {
  return (
    <Link href={`/minu/${encodeURIComponent(slug)}/fotod`} prefetch={false} className="self-start underline">
      {t("photo.link")}
    </Link>
  );
}
