import type { Metadata } from "next";
import { Suspense } from "react";
import { HEADING } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("account.admin.nav") };

export default function ClaimsPage() {
  return (
    <Suspense>
      <Claims />
    </Suspense>
  );
}

async function Claims() {
  await requireAdmin();
  return <h1 className={HEADING}>{t("account.admin.nav")}</h1>;
}
