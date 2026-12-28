/** The dashboard's flag for bookings that overlap the company's own calendar. Nothing without one. */
import Link from "next/link";
import { dismissBookingClash } from "@/app/minu/[slug]/eksport/actions";
import { AdminForm } from "@/components/admin/form";
import { BUTTON, HINT, SUBHEADING } from "@/components/admin/styles";
import type { Clash } from "@/lib/calendar-export/clashes";
import { formatDate, message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";

export function BookingClashes({ slug, clashes }: { slug: string; clashes: Clash[] }) {
  if (clashes.length === 0) return null;

  return (
    <section className="flex flex-col gap-3 rounded border border-amber-500 p-3">
      <h2 className={SUBHEADING}>{t("conflict.heading")}</h2>
      <p className="text-sm">{t("conflict.intro")}</p>
      <ul className="flex flex-col gap-3">
        {clashes.map((clash) => (
          <li key={clash.bookingId} className="flex flex-col gap-2">
            <p>
              {message("conflict.item", {
                unit: clash.unitName,
                from: formatDate(clash.startDate),
                to: formatDate(clash.endDate),
              })}
            </p>
            <AdminForm
              action={dismissBookingClash}
              buttons={
                <button type="submit" className={BUTTON}>
                  {t("conflict.same")}
                </button>
              }
            >
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="booking" value={clash.bookingId} />
            </AdminForm>
          </li>
        ))}
      </ul>
      <p className={HINT}>{t("conflict.same.hint")}</p>
      <Link href={`/minu/${encodeURIComponent(slug)}/broneeringud`} prefetch={false} className="self-start underline">
        {t("setup.links.broneeringud")}
      </Link>
    </section>
  );
}
