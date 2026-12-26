import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminForm } from "@/components/admin/form";
import { HEADING, HINT } from "@/components/admin/styles";
import { RateFields } from "@/components/estimate/RateFields";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { getCompanyDetail } from "@/lib/admin/queries";
import { readRates } from "@/lib/estimate/rates";
import { t } from "@/lib/i18n";
import { saveCompanyRates } from "./actions";

export const metadata: Metadata = { title: t("estimate.rates.title") };
export const instant = false;

export default async function RatesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { access } = await requireCompany((await params).slug);
  const dashboard = `/minu/${encodeURIComponent(access.slug)}`;
  // The dashboard says why nothing can be changed, or asks for the terms.
  if (!access.editable) redirect(dashboard);
  const db = accountDb();
  const { products } = (await getCompanyDetail(db, access.id)) ?? notFound();
  const stored = await readRates(db, access.id);
  const active = products.filter((product) => product.active);

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={dashboard} prefetch={false} className="text-sm underline">
          {t("estimate.rates.back")}
        </Link>
        <h1 className={HEADING}>{t("estimate.rates.title")}</h1>
        <p className={HINT}>{t("estimate.rates.intro")}</p>
      </header>
      {active.length === 0 ? (
        <p>{t("estimate.rates.noProducts")}</p>
      ) : (
        // Rebuilt from the stored values when they change, so new extras get their ids.
        <AdminForm action={saveCompanyRates} version={JSON.stringify(stored)}>
          <input type="hidden" name="slug" value={access.slug} />
          <RateFields products={active} {...stored} />
        </AdminForm>
      )}
    </>
  );
}
