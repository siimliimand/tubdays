import type { Metadata } from "next";
import { Suspense } from "react";
import { importCompanies } from "@/app/admin/actions";
import { ImportForm } from "@/components/admin/ImportForm";
import { HEADING, HINT } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("admin.import.heading") };

export default function ImportPage() {
  return (
    <Suspense>
      <Import />
    </Suspense>
  );
}

async function Import() {
  await requireAdmin();
  return (
    <>
      <h1 className={HEADING}>{t("admin.import.heading")}</h1>
      <p className={HINT}>{t("admin.import.hint")}</p>
      <ImportForm action={importCompanies} />
    </>
  );
}
