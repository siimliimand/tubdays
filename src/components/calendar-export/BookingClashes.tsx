/** The flag for bookings that overlap the company's own calendar. Nothing without one. */
import Link from "next/link";
import { dismissBookingClash } from "@/app/minu/[slug]/eksport/actions";
import { AdminForm } from "@/components/admin/form";
import { BUTTON, SUBHEADING } from "@/components/admin/styles";
import type { Clash } from "@/lib/calendar-export/clashes";
import { eventValues } from "@/lib/calendar-export/email";
import { formatDate, message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";

interface Props {
  slug: string;
  clashes: Clash[];
  /** The bookings page itself has no use for a link to itself. */
  onBookingsPage?: boolean;
}

export function BookingClashes({ slug, clashes, onBookingsPage }: Props) {
  if (clashes.length === 0) return null;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-warn bg-warn-tint p-3">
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
            {clash.events.map((event) => (
              <p key={`${event.calendar} ${event.start} ${event.end}`} className="font-medium">
                {message("conflict.event", eventValues(event))}
              </p>
            ))}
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
      <div className="flex flex-col gap-1 text-sm">
        <h3 className="font-medium">{t("conflict.fix.heading")}</h3>
        <ul className="list-disc pl-5">
          <li>{t("conflict.fix.same")}</li>
          <li>{t("conflict.fix.wrong")}</li>
          <li>{t("conflict.fix.double")}</li>
        </ul>
      </div>
      {!onBookingsPage && (
        <Link href={`/minu/${encodeURIComponent(slug)}/broneeringud`} prefetch={false} className="self-start underline">
          {t("setup.links.broneeringud")}
        </Link>
      )}
    </section>
  );
}
