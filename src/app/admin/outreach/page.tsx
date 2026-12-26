import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HEADING, HINT, ROW, SUBHEADING, TABLE } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { todayInTallinn } from "@/lib/admin/dates";
import { createDb } from "@/lib/db/client";
import { nextToContact } from "@/lib/db/queries";
import { formatDate, message } from "@/lib/directory/format";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";
import { refusalFor } from "@/lib/outreach/eligibility";
import { contactedBefore } from "@/lib/outreach/queue";
import { findTarget } from "@/lib/outreach/send";

export const metadata: Metadata = { title: t("admin.nav.outreach") };

type SearchParams = Promise<{ saadetud?: string }>;

export default function OutreachPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense>
      <NextToContact searchParams={searchParams} />
    </Suspense>
  );
}

const company = ({ id, name }: { id: string; name: string }) => (
  <Link href={`/admin/companies/${id}`} prefetch={false} className="underline">
    {name}
  </Link>
);

const write = (id: string) => (
  <Link href={`/admin/outreach/${id}`} prefetch={false} className="underline">
    {t("outreach.admin.write")}
  </Link>
);

async function NextToContact({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const db = createDb(getBinding("DB"));
  const { saadetud } = await searchParams;
  const sent = saadetud ? await findTarget(db, saadetud) : null;
  const companies = await nextToContact(db, 50);
  const again = await contactedBefore(db);
  const today = todayInTallinn();

  return (
    <>
      <h1 className={HEADING}>{t("admin.outreach.next")}</h1>
      {sent && (
        <p role="status" className="text-sm text-green-600">
          {message("outreach.admin.sent", { company: sent.name })}
        </p>
      )}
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
              <th />
            </tr>
          </thead>
          <tbody>
            {companies.map((row) => {
              // Never contacted, so there is no contact date or objection to check.
              const refusal = refusalFor({ ...row, doNotContact: false, lastContactAt: null }, today);
              return (
                <tr key={row.id} className={ROW}>
                  <td>{company(row)}</td>
                  <td>{row.email}</td>
                  <td className="whitespace-nowrap">{row.phone}</td>
                  <td className="break-all">{row.website}</td>
                  <td>{refusal ? <span className={HINT}>{t(`outreach.refusal.${refusal}`)}</span> : write(row.id)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {again.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className={SUBHEADING}>{t("outreach.admin.again")}</h2>
          <p className={HINT}>{t("outreach.admin.againHint")}</p>
          <table className={TABLE}>
            <thead>
              <tr>
                <th>{t("admin.companies.name")}</th>
                <th>{t("admin.field.email")}</th>
                <th>{t("admin.outreach.lastContactAt")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {again.map((row) => (
                <tr key={row.id} className={ROW}>
                  <td>{company(row)}</td>
                  <td>{row.email}</td>
                  <td>{row.lastContactAt && formatDate(row.lastContactAt)}</td>
                  <td>{write(row.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
