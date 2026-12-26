import type { Metadata } from "next";
import { Suspense } from "react";
import { HEADING } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("places.admin.nav") };

export default function PlacesPage() {
  return (
    <Suspense>
      <Places />
    </Suspense>
  );
}

async function Places() {
  await requireAdmin();
  return <h1 className={HEADING}>{t("places.admin.nav")}</h1>;
}
