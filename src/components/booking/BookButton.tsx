/** The company page's way into the booking form. Renders nothing when booking is off. */
import Link from "next/link";
import { isBookingOpen } from "@/lib/booking/open";
import { t } from "@/lib/i18n";
import { PATHS } from "@/lib/seo/url";

export async function BookButton({ slug }: { slug: string }) {
  if (!(await isBookingOpen(slug))) return null;
  return (
    <Link
      href={`${PATHS.company(slug)}/broneeri`}
      prefetch={false}
      className="inline-flex min-h-11 items-center self-start rounded-md bg-foreground px-5 py-2 font-medium text-background"
    >
      {t("booking.button")}
    </Link>
  );
}
