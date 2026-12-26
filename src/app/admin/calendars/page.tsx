import type { Metadata } from "next";
import { Suspense } from "react";
import { HEADING } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("calendar.admin.nav") };

export default function CalendarsPage() {
  return (
    <Suspense>
      <Calendars />
    </Suspense>
  );
}

async function Calendars() {
  await requireAdmin();
  return <h1 className={HEADING}>{t("calendar.admin.nav")}</h1>;
}
