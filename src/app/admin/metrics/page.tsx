import type { Metadata } from "next";
import { Suspense } from "react";
import { HEADING } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("metrics.admin.heading") };

export default function MetricsPage() {
  return (
    <Suspense>
      <Metrics />
    </Suspense>
  );
}

async function Metrics() {
  await requireAdmin();
  return <h1 className={HEADING}>{t("metrics.admin.heading")}</h1>;
}
