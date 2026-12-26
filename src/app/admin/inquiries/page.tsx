import type { Metadata } from "next";
import { Suspense } from "react";
import { HEADING } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("inquiry.admin.heading") };

export default function InquiriesPage() {
  return (
    <Suspense>
      <Inquiries />
    </Suspense>
  );
}

async function Inquiries() {
  await requireAdmin();
  return <h1 className={HEADING}>{t("inquiry.admin.heading")}</h1>;
}
