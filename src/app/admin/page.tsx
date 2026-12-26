import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { verifyAccessJwt } from "@/lib/access";
import { getEnv } from "@/lib/env";
import { checkHealth, type HealthEnv } from "@/lib/health";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("admin.heading"), robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-16">
      <Suspense>
        <AdminOverview />
      </Suspense>
    </main>
  );
}

/** Renders only for a verified Access identity; local development has no Access in front of it. */
async function AdminOverview() {
  const requestHeaders = await headers();
  const env = getEnv();
  const isLocal = String(env.ENVIRONMENT) === "development";
  const identity = isLocal
    ? null
    : await verifyAccessJwt(requestHeaders.get("cf-access-jwt-assertion"), {
        teamDomain: env.ACCESS_TEAM_DOMAIN,
        audience: env.ACCESS_AUD,
      });
  if (!isLocal && !identity) notFound();

  const report = await checkHealth(env as HealthEnv);

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{t("admin.heading")}</h1>
      <p>
        {t("admin.signedInAs")}: <strong>{identity?.email ?? t("admin.localDevelopment")}</strong>
      </p>
      <section>
        <h2 className="mb-2 text-lg font-medium">{t("admin.services")}</h2>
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
