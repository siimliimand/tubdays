import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HEADING, HINT, INPUT, ROW, TABLE } from "@/components/admin/styles";
import { buttonClass } from "@/components/ui/Button";
import { requireAdmin } from "@/lib/admin/auth";
import { listCompanies } from "@/lib/admin/queries";
import { createDb } from "@/lib/db/client";
import { COMPANY_STATUSES, OUTREACH_STATUSES } from "@/lib/db/validation";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("admin.nav.companies") };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function CompaniesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense>
      <Companies searchParams={searchParams} />
    </Suspense>
  );
}

async function Companies({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q : "";
  const status = COMPANY_STATUSES.find((s) => s === params.status);
  const outreach = OUTREACH_STATUSES.find((s) => s === params.outreach);
  const companies = await listCompanies(createDb(getBinding("DB")), { search, status, outreach });

  return (
    <>
      <h1 className={HEADING}>{t("admin.nav.companies")}</h1>
      <form method="get" className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          {t("admin.companies.search")}
          <input type="search" name="q" defaultValue={search} className={INPUT} />
        </label>
        <label className="flex flex-col gap-1">
          {t("admin.companies.status")}
          <select name="status" defaultValue={status ?? ""} className={INPUT}>
            <option value="">{t("admin.companies.all")}</option>
            {COMPANY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`admin.status.${s}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          {t("admin.outreach.status")}
          <select name="outreach" defaultValue={outreach ?? ""} className={INPUT}>
            <option value="">{t("admin.companies.all")}</option>
            {OUTREACH_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`admin.outreach.${s}`)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={buttonClass("primary", "self-end")}>
          {t("admin.companies.filter")}
        </button>
      </form>

      <p className={HINT}>
        {t("admin.companies.count")}: {companies.length}
      </p>
      {companies.length === 0 ? (
        <p>{t("admin.companies.empty")}</p>
      ) : (
        <table className={TABLE}>
          <thead>
            <tr>
              <th>{t("admin.companies.name")}</th>
              <th>{t("admin.companies.status")}</th>
              <th>{t("admin.companies.outreach")}</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((company) => (
              <tr key={company.id} className={ROW}>
                <td>
                  <Link href={`/admin/companies/${company.id}`} prefetch={false} className="underline">
                    {company.name}
                  </Link>
                </td>
                <td>{t(`admin.status.${company.status}`)}</td>
                <td>
                  {t(`admin.outreach.${company.outreachStatus}`)}
                  {company.doNotContact && ` · ${t("admin.outreach.doNotContact")}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
