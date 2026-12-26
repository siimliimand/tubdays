import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HEADING, HINT, ROW, TABLE } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { createDb } from "@/lib/db/client";
import { nextToContact } from "@/lib/db/queries";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("admin.nav.outreach") };

export default function OutreachPage() {
  return (
    <Suspense>
      <NextToContact />
    </Suspense>
  );
}

async function NextToContact() {
  await requireAdmin();
  const companies = await nextToContact(createDb(getBinding("DB")), 50);

  return (
    <>
      <h1 className={HEADING}>{t("admin.outreach.next")}</h1>
      <p className={HINT}>{t("admin.outreach.nextHint")}</p>
      {companies.length === 0 ? (
        <p>{t("admin.outreach.nextEmpty")}</p>
      ) : (
        <table className={TABLE}>
          <thead>
            <tr>
              <th>{t("admin.companies.name")}</th>
              <th>{t("admin.field.email")}</th>
              <th>{t("admin.field.phone")}</th>
              <th>{t("admin.field.website")}</th>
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
                <td>{company.email}</td>
                <td className="whitespace-nowrap">{company.phone}</td>
                <td className="break-all">{company.website}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
