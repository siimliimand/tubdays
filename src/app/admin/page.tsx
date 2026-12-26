import type { Metadata } from "next";
import { Suspense } from "react";
import { HEADING, SUBHEADING } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { getEnv } from "@/lib/env";
import { checkHealth, type HealthEnv } from "@/lib/health";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("admin.heading") };

export default function AdminPage() {
  return (
    <Suspense>
      <AdminOverview />
    </Suspense>
  );
}

async function AdminOverview() {
  const identity = await requireAdmin();
  const report = await checkHealth(getEnv() as HealthEnv);

  return (
    <>
      <h1 className={HEADING}>{t("admin.heading")}</h1>
      <p>
        {t("admin.signedInAs")}: <strong>{identity?.email ?? t("admin.localDevelopment")}</strong>
      </p>
      <section className="max-w-md">
        <h2 className={`mb-2 ${SUBHEADING}`}>{t("admin.services")}</h2>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {Object.entries(report.checks).map(([name, result]) => (
            <li key={name} className="flex justify-between py-2">
              <span>{name}</span>
              <span className={result === "ok" ? "text-green-600" : "text-red-600"}>{result}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
