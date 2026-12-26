import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HEADING, HINT, ROW, TABLE } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { createDb } from "@/lib/db/client";
import { formatDate } from "@/lib/directory/format";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";
import { listInquiries } from "@/lib/inquiry/admin";
import { removeInquiry } from "./actions";

export const metadata: Metadata = { title: t("inquiry.admin.heading") };

export default function InquiriesPage() {
  return (
    <Suspense>
      <Inquiries />
    </Suspense>
  );
}

const TIME = new Intl.DateTimeFormat("et-EE", {
  timeZone: "Europe/Tallinn",
  dateStyle: "short",
  timeStyle: "short",
});

async function Inquiries() {
  await requireAdmin();
  const inquiries = await listInquiries(createDb(getBinding("DB")));

  return (
    <>
      <h1 className={HEADING}>{t("inquiry.admin.heading")}</h1>
      <p className={HINT}>{t("inquiry.admin.hint")}</p>
      {inquiries.length === 0 ? (
        <p>{t("inquiry.admin.empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={`${TABLE} [&_td]:align-top`}>
            <thead>
              <tr>
                <th>{t("inquiry.admin.created")}</th>
                <th>{t("inquiry.admin.company")}</th>
                <th>{t("inquiry.admin.dates")}</th>
                <th>{t("inquiry.admin.status")}</th>
                <th>{t("inquiry.admin.contact")}</th>
                <th>{t("inquiry.admin.details")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {inquiries.map((row) => (
                <tr key={row.id} className={ROW}>
                  <td>{TIME.format(new Date(row.createdAt))}</td>
                  <td>
                    <Link href={`/admin/companies/${row.companyId}`} prefetch={false} className="underline">
                      {row.companyName}
                    </Link>
                  </td>
                  <td>
                    {formatDate(row.dateFrom)}
                    {row.dateTo !== row.dateFrom && ` – ${formatDate(row.dateTo)}`}
                  </td>
                  <td className={row.status === "failed" || row.status === "pending" ? "text-red-600" : ""}>
                    {t(`inquiry.status.${row.status}`)}
                  </td>
                  <td>
                    {row.name}
                    <br />
                    <a href={`mailto:${row.email}`} className="underline">
                      {row.email}
                    </a>
                    {row.phone && (
                      <>
                        <br />
                        {row.phone}
                      </>
                    )}
                  </td>
                  <td className="max-w-xs break-words">
                    {[
                      row.place,
                      row.productType && t(`directory.product.${row.productType}`),
                      row.people && `${t("inquiry.email.label.people")}: ${row.people}`,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                    {row.message && <p className="whitespace-pre-line text-zinc-500">{row.message}</p>}
                  </td>
                  <td>
                    {/* Two clicks, without JavaScript. */}
                    <details>
                      <summary className="cursor-pointer underline">{t("inquiry.admin.delete")}</summary>
                      <form action={removeInquiry}>
                        <input type="hidden" name="id" value={row.id} />
                        <button type="submit" className="mt-1 whitespace-nowrap text-red-600 underline">
                          {t("inquiry.admin.confirmDelete")}
                        </button>
                      </form>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
