import Link from "next/link";
import { HINT, SUBHEADING } from "@/components/admin/styles";
import type { BookingReadiness } from "@/lib/booking-setup/types";
import { t } from "@/lib/i18n";
import { Checklist } from "./Checklist";

/** The dashboard's way to the booking pages. */
const PAGES = ["broneerimine", "kalender", "broneeringud", "jaga", "eksport"] as const;

export function BookingLinks({ slug, readiness }: { slug: string; readiness: BookingReadiness }) {
  const { on, missing } = readiness;
  return (
    <section className="flex flex-col gap-2">
      <h2 className={SUBHEADING}>{t("setup.links.heading")}</h2>
      <p className="text-sm">{t(on ? "setup.state.on" : "setup.state.off")}</p>
      {missing.length > 0 && (
        <>
          <p className={HINT}>{t("setup.checklist")}</p>
          <Checklist slug={slug} missing={missing} />
        </>
      )}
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
