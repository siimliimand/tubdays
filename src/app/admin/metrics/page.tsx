import type { Metadata } from "next";
import { Suspense } from "react";
import { HEADING } from "@/components/admin/styles";
import { MetricsReport } from "@/components/metrics/MetricsReport";
import { requireAdmin } from "@/lib/admin/auth";
import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";
import { metricDay, reportWeeks } from "@/lib/metrics/days";
import { buildReport } from "@/lib/metrics/report";
import { readCounts } from "@/lib/metrics/store";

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
  const today = metricDay(new Date());
  const rows = await readCounts(createDb(getBinding("DB")), reportWeeks(today).at(-1)!);

  return (
    <>
      <h1 className={HEADING}>{t("metrics.admin.heading")}</h1>
      <MetricsReport report={buildReport(rows, today)} />
    </>
  );
}
