import Link from "next/link";
import { SUBHEADING } from "@/components/admin/styles";
import { t } from "@/lib/i18n";

/** The dashboard's way to the booking pages. */
const PAGES = ["broneerimine", "kalender", "broneeringud", "jaga", "eksport"] as const;

export function BookingLinks({ slug }: { slug: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className={SUBHEADING}>{t("setup.links.heading")}</h2>
      <ul className="flex flex-col gap-1">
        {PAGES.map((page) => (
          <li key={page}>
            <Link href={`/minu/${encodeURIComponent(slug)}/${page}`} prefetch={false} className="underline">
              {t(`setup.links.${page}`)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
