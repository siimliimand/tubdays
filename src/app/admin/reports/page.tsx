import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HEADING, HINT, ROW, SUBHEADING, TABLE } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { todayInTallinn } from "@/lib/admin/dates";
import { REFERRAL_WINDOWS, referralCounts, stalePrices } from "@/lib/admin/reports";
import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("admin.reports.heading") };

export default function ReportsPage() {
  return (
    <Suspense>
      <Reports />
    </Suspense>
  );
}

const companyLink = (id: string, name: string) => (
  <Link href={`/admin/companies/${id}`} prefetch={false} className="underline">
    {name}
  </Link>
);

const windowHeadings = () => REFERRAL_WINDOWS.map((days) => <th key={days}>{t(`admin.reports.days${days}`)}</th>);

async function Reports() {
  await requireAdmin();
  const db = createDb(getBinding("DB"));
  const [prices, referrals] = await Promise.all([stalePrices(db, todayInTallinn()), referralCounts(db)]);

  return (
    <>
      <h1 className={HEADING}>{t("admin.reports.heading")}</h1>

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("admin.reports.freshness")}</h2>
        {prices.length === 0 ? (
          <p>{t("admin.reports.freshnessEmpty")}</p>
        ) : (
          <table className={TABLE}>
            <thead>
              <tr>
                <th>{t("admin.companies.name")}</th>
                <th>{t("admin.offer.product")}</th>
                <th>{t("admin.offer.price")}</th>
                <th>{t("admin.offer.priceChecked")}</th>
                <th>{t("admin.reports.age")}</th>
                <th>{t("admin.companies.status")}</th>
              </tr>
            </thead>
            <tbody>
              {prices.map((price, i) => (
                <tr key={i} className={ROW}>
                  <td>{companyLink(price.companyId, price.companyName)}</td>
                  <td>{price.productName ?? t("admin.offer.companyPrice")}</td>
                  <td>
                    <a href={price.sourceUrl} rel="noreferrer" target="_blank" className="underline">
                      {(price.amount / 100).toLocaleString("et-EE", { style: "currency", currency: "EUR" })}
                    </a>
                  </td>
                  <td>{price.checkedAt}</td>
                  <td>{price.age}</td>
                  <td className={price.hidden ? "text-red-600" : ""}>
                    {t(price.hidden ? "admin.reports.hidden" : "admin.reports.due")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("admin.reports.referrals")}</h2>
        {referrals.companies.length === 0 && <p className={HINT}>{t("admin.reports.referralsEmpty")}</p>}
        <table className={TABLE}>
          <thead>
            <tr>
              <th>{t("admin.reports.total")}</th>
              {windowHeadings()}
            </tr>
          </thead>
          <tbody>
            {referrals.totals.map(({ type, counts }) => (
              <tr key={type} className={ROW}>
                <td>{t(`admin.referral.${type}`)}</td>
                {counts.map((n, i) => (
                  <td key={i} className="tabular-nums">
                    {n}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {referrals.companies.length > 0 && (
          <table className={TABLE}>
            <thead>
              <tr>
                <th>{t("admin.companies.name")}</th>
                <th>{t("admin.reports.event")}</th>
                {windowHeadings()}
              </tr>
            </thead>
            <tbody>
              {referrals.companies.map((row) => (
                <tr key={`${row.companyId}:${row.type}`} className={ROW}>
                  <td>{companyLink(row.companyId, row.companyName)}</td>
                  <td>{t(`admin.referral.${row.type}`)}</td>
                  {row.counts.map((n, i) => (
                    <td key={i} className="tabular-nums">
                      {n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
