import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HEADING } from "@/components/admin/styles";
import { requireCompany } from "@/lib/account/session";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("setup.links.broneerimine") };
export const instant = false;

export default async function BookingSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { access } = await requireCompany((await params).slug);
  // The dashboard says why nothing can be changed, or asks for the terms.
  if (!access.editable) redirect(`/minu/${encodeURIComponent(access.slug)}`);
  return <h1 className={HEADING}>{t("setup.links.broneerimine")}</h1>;
}
