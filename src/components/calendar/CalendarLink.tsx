import Link from "next/link";
import { SUBHEADING } from "@/components/admin/styles";
import { t } from "@/lib/i18n";

/** The dashboard's way to the calendar page. */
export function CalendarLink({ slug }: { slug: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className={SUBHEADING}>{t("calendar.heading")}</h2>
      <p className="text-sm">{t("calendar.link.intro")}</p>
      <Link href={`/minu/${encodeURIComponent(slug)}/kalendrid`} prefetch={false} className="self-start underline">
        {t("calendar.link.manage")}
      </Link>
    </section>
  );
}
