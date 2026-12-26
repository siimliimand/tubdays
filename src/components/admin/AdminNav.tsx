import Link from "next/link";
import { t, type MessageKey } from "@/lib/i18n";

const LINKS: [string, MessageKey][] = [
  ["/admin", "admin.nav.overview"],
  ["/admin/companies", "admin.nav.companies"],
  ["/admin/outreach", "admin.nav.outreach"],
  ["/admin/inquiries", "inquiry.admin.nav"],
  ["/admin/claims", "account.admin.nav"],
  ["/admin/calendars", "calendar.admin.nav"],
  ["/admin/places", "places.admin.nav"],
  ["/admin/import", "admin.nav.import"],
  ["/admin/reports", "admin.nav.reports"],
  ["/admin/metrics", "metrics.admin.nav"],
];

export function AdminNav() {
  return (
    <nav aria-label={t("admin.nav.label")} className="flex flex-wrap gap-4 text-sm font-medium">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} prefetch={false} className="underline-offset-4 hover:underline">
          {t(label)}
        </Link>
      ))}
    </nav>
  );
}
