import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HEADING, HINT } from "@/components/admin/styles";
import { CopyField } from "@/components/widget/CopyField";
import { appOrigin } from "@/lib/account/mail";
import { requireCompany } from "@/lib/account/session";
import { isBookingOpen } from "@/lib/booking/open";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";
import { bookingSnippets } from "@/lib/widget/snippets";

export const metadata: Metadata = { title: t("widget.share.title") };
export const instant = false;

export default async function SharePage({ params }: { params: Promise<{ slug: string }> }) {
  const { access } = await requireCompany((await params).slug);
  const dashboard = `/minu/${encodeURIComponent(access.slug)}`;
  // The dashboard says why nothing can be changed, or asks for the terms.
  if (!access.editable) redirect(dashboard);
  const origin = appOrigin(getEnv().ENVIRONMENT, (await headers()).get("host"));
  const snippets = bookingSnippets(origin, access.slug);

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={dashboard} prefetch={false} className="text-sm underline">
          {t("widget.share.back")}
        </Link>
        <h1 className={HEADING}>{t("widget.share.title")}</h1>
        <p className={HINT}>{t("widget.share.intro")}</p>
      </header>
      {!(await isBookingOpen(access.slug)) && (
        <p role="status" className="rounded-lg border border-warn bg-warn-tint p-3 text-sm">
          {t("widget.share.off")}
        </p>
      )}
      <CopyField label={t("widget.share.link")} hint={t("widget.share.link.hint")} value={snippets.link} />
      <CopyField label={t("widget.share.script")} hint={t("widget.share.script.hint")} value={snippets.script} />
      <CopyField label={t("widget.share.iframe")} hint={t("widget.share.iframe.hint")} value={snippets.iframe} />
    </>
  );
}
