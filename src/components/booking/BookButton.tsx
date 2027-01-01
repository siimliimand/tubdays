/** The company page's way into the booking form. Renders nothing when booking is off. */
import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { isBookingOpen } from "@/lib/booking/open";
import { t } from "@/lib/i18n";
import { PATHS } from "@/lib/seo/url";

export async function BookButton({ slug }: { slug: string }) {
  if (!(await isBookingOpen(slug))) return null;
  return (
    <Link
      href={`${PATHS.company(slug)}/broneeri`}
      prefetch={false}
      className={buttonClass("primary", "self-start")}
    >
      {t("booking.button")}
    </Link>
  );
}
