import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { saveCompanyDetails, saveCompanyOffer, saveCompanyOutreach, withdrawFromPublic } from "@/app/admin/actions";
import { BookingPilot } from "@/components/booking-setup/BookingPilot";
import { FutureBookingsWarning } from "@/components/booking/FutureBookingsWarning";
import { DetailsFields, OfferFields, OutreachFields, WithdrawFields } from "@/components/admin/CompanyFields";
import { AdminForm } from "@/components/admin/form";
import { AdminPhotos } from "@/components/photos/AdminPhotos";
import { BUTTON, HEADING, HINT, SUBHEADING } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { todayInTallinn } from "@/lib/admin/dates";
import { getCompanyDetail } from "@/lib/admin/queries";
import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("admin.nav.companies") };

type Params = Promise<{ id: string }>;

export default function CompanyPage({ params }: { params: Params }) {
  return (
    <Suspense>
      <Company params={params} />
    </Suspense>
  );
}

async function Company({ params }: { params: Params }) {
  await requireAdmin();
  const { id } = await params;
  const detail = await getCompanyDetail(createDb(getBinding("DB")), id);
  if (!detail) notFound();
  const { company, products } = detail;
  const hidden = <input type="hidden" name="id" value={company.id} />;

  return (
    <>
      <div>
        <h1 className={HEADING}>{company.name}</h1>
        <p className={HINT}>
          {t(`admin.status.${company.status}`)} · {t("admin.details.slug")}: {company.slug}
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("admin.details.heading")}</h2>
        <AdminForm action={saveCompanyDetails} version={company.status}>
          {hidden}
          <DetailsFields company={company} />
        </AdminForm>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("admin.offer.heading")}</h2>
        {/* Rebuilt when products are added or switched, so new rows get their ids. */}
        <AdminForm action={saveCompanyOffer} version={products.map((p) => `${p.id}:${p.active}`).join()}>
          {hidden}
          <OfferFields detail={detail} today={todayInTallinn()} />
        </AdminForm>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("admin.outreach.heading")}</h2>
        <AdminForm action={saveCompanyOutreach}>
          {hidden}
          <OutreachFields outreach={detail.outreach} />
        </AdminForm>
      </section>

      <AdminPhotos companyId={company.id} />

      <BookingPilot companyId={company.id} />

      {company.status !== "removed" && (
        <section className="flex flex-col gap-3 rounded border border-red-600/40 p-4">
          <h2 className={SUBHEADING}>{t("admin.withdraw.heading")}</h2>
          <p className={HINT}>{t("admin.withdraw.hint")}</p>
          <FutureBookingsWarning companyId={company.id} />
          <AdminForm
            action={withdrawFromPublic}
            version={company.status}
            buttons={
              <div className="flex gap-3">
                {company.status !== "hidden" && (
                  <button type="submit" name="status" value="hidden" className={BUTTON}>
                    {t("admin.withdraw.hide")}
                  </button>
                )}
                <button type="submit" name="status" value="removed" className={BUTTON}>
                  {t("admin.withdraw.remove")}
                </button>
              </div>
            }
          >
            {hidden}
            <WithdrawFields />
          </AdminForm>
        </section>
      )}
    </>
  );
}
