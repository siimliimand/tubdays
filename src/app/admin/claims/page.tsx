import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminForm, Field, FieldError } from "@/components/admin/form";
import { FutureBookingsWarning } from "@/components/booking/FutureBookingsWarning";
import { BUTTON, HEADING, HINT, INPUT, ROW, SUBHEADING } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { claimQueue } from "@/lib/account/claim";
import { accountDb } from "@/lib/account/db";
import { estonianDate } from "@/lib/directory/today";
import { formatDate } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import { approveRequest, carryOutRemoval, rejectClaimRequest, removeAccess } from "./actions";

export const metadata: Metadata = { title: t("account.admin.nav") };

export default function ClaimsPage() {
  return (
    <Suspense>
      <Claims />
    </Suspense>
  );
}

const day = (timestamp: string) => formatDate(estonianDate(new Date(timestamp)));

const button = (label: string) => (
  <button type="submit" className={BUTTON}>
    {label}
  </button>
);

function Confirm() {
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="confirm" />
        {t("account.admin.confirm")}
      </label>
      <FieldError name="confirm" />
    </div>
  );
}

async function Claims() {
  await requireAdmin();
  const { requests, links } = await claimQueue(accountDb());

  return (
    <>
      <h1 className={HEADING}>{t("account.admin.nav")}</h1>

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("account.admin.requests")}</h2>
        {requests.length === 0 && <p className={HINT}>{t("account.admin.noRequests")}</p>}
        {requests.map((request) => {
          const id = <input type="hidden" name="id" value={request.id} />;
          return (
            <article key={request.id} className={`${ROW} flex flex-col gap-2 py-3`}>
              <h3 className="font-medium">
                {t(request.kind === "removal" ? "account.admin.removal" : "account.admin.manual")}:{" "}
                <Link href={`/admin/companies/${request.companyId}`} prefetch={false} className="underline">
                  {request.companyName}
                </Link>
              </h3>
              <p className={HINT}>
                {[day(request.createdAt), request.name, request.phone, request.email].filter(Boolean).join(" · ")}
              </p>
              {request.message && <p className="whitespace-pre-line text-sm">{request.message}</p>}
              {request.kind === "manual" ? (
                <>
                  <p className="text-sm font-medium">
                    {request.companyPhone
                      ? `${t("account.admin.listedPhone")}: ${request.companyPhone}`
                      : t("account.admin.noListedPhone")}
                  </p>
                  <AdminForm action={approveRequest} buttons={button(t("account.admin.approve"))}>
                    {id}
                    <Field name="email" label={t("account.admin.approveEmail")} className="max-w-sm">
                      <input type="email" name="email" className={INPUT} defaultValue={request.email ?? ""} />
                    </Field>
                  </AdminForm>
                </>
              ) : (
                <>
                  <FutureBookingsWarning companyId={request.companyId} />
                  <AdminForm action={carryOutRemoval} buttons={button(t("account.admin.remove"))}>
                    {id}
                    <Confirm />
                  </AdminForm>
                </>
              )}
              <AdminForm action={rejectClaimRequest} buttons={button(t("account.admin.reject"))}>
                {id}
              </AdminForm>
            </article>
          );
        })}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("account.admin.links")}</h2>
        {links.length === 0 && <p className={HINT}>{t("account.admin.noLinks")}</p>}
        {links.map((link) => (
          <article key={`${link.companyId}:${link.userId}`} className={`${ROW} flex flex-col gap-2 py-3`}>
            <p>
              <Link href={`/admin/companies/${link.companyId}`} prefetch={false} className="font-medium underline">
                {link.companyName}
              </Link>{" "}
              · {link.email} · {day(link.linkedAt)}
              {!link.termsAcceptedAt && ` · ${t("account.admin.noTerms")}`}
            </p>
            <FutureBookingsWarning companyId={link.companyId} />
            <AdminForm action={removeAccess} buttons={button(t("account.admin.unlink"))}>
              <input type="hidden" name="companyId" value={link.companyId} />
              <input type="hidden" name="userId" value={link.userId} />
              <Confirm />
            </AdminForm>
          </article>
        ))}
      </section>
    </>
  );
}
