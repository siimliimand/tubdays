import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HEADING, HINT, SUBHEADING, TABLE, ROW } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { errorText } from "@/lib/calendar/errors";
import { adoptionReport } from "@/lib/calendar/queries";
import { createDb } from "@/lib/db/client";
import { formatDate, message } from "@/lib/directory/format";
import { estonianDate } from "@/lib/directory/today";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("calendar.admin.nav") };

export default function CalendarsPage() {
  return (
    <Suspense>
      <Calendars />
    </Suspense>
  );
}

async function Calendars() {
  await requireAdmin();
  const { claimed, connected, working, failing } = await adoptionReport(createDb(getBinding("DB")), new Date());

  return (
    <>
      <h1 className={HEADING}>{t("calendar.admin.nav")}</h1>
      <p className="text-lg">{message("calendar.admin.working", { working, claimed })}</p>
      <p className={HINT}>{message("calendar.admin.connected", { connected })}</p>

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("calendar.admin.failing")}</h2>
        {failing.length === 0 ? (
          <p className={HINT}>{t("calendar.admin.noFailing")}</p>
        ) : (
          <table className={TABLE}>
            <thead>
              <tr>
                <th>{t("calendar.admin.company")}</th>
                <th>{t("calendar.field.label")}</th>
                <th>{t("calendar.admin.problem")}</th>
                <th>{t("calendar.admin.lastRead")}</th>
              </tr>
            </thead>
            <tbody>
              {failing.map((feed, index) => (
                <tr key={index} className={ROW}>
                  <td>
                    <Link href={`/admin/companies/${feed.companyId}`} prefetch={false} className="underline">
                      {feed.companyName}
                    </Link>
                  </td>
                  <td>{feed.label}</td>
                  <td>{feed.errorCode ? errorText(feed.errorCode) : t("calendar.admin.stale")}</td>
                  <td>{feed.lastSuccessAt ? formatDate(estonianDate(new Date(feed.lastSuccessAt))) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
