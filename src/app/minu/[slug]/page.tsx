import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContactFields, OfferFields } from "@/components/account/fields";
import { Completeness, StatsTable } from "@/components/account/overview";
import { AdminForm, FieldError } from "@/components/admin/form";
import { BookingLinks } from "@/components/booking-setup/BookingLinks";
import { NewTerms } from "@/components/booking/NewTerms";
import { BookingClashes } from "@/components/calendar-export/BookingClashes";
import { CalendarLink } from "@/components/calendar/CalendarLink";
import { RatesLink } from "@/components/estimate/RatesLink";
import { BUTTON, HEADING, HINT, INPUT, SUBHEADING } from "@/components/admin/styles";
import { StatsEmailToggle } from "@/components/outreach/StatsEmailToggle";
import { PhotoLink } from "@/components/photos/PhotoLink";
import { todayInTallinn } from "@/lib/admin/dates";
import { getCompanyDetail } from "@/lib/admin/queries";
import { openRemoval } from "@/lib/account/claim";
import { acceptedCurrentTerms } from "@/lib/account/edit";
import { missingParts, oldestPriceAge } from "@/lib/account/completeness";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { bookingReady } from "@/lib/booking-setup/ready";
import { openClashes } from "@/lib/calendar-export/clashes";
import { readRates } from "@/lib/estimate/rates";
import { companyStats } from "@/lib/account/stats";
import { hasPhoto } from "@/lib/photos/has";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { t } from "@/lib/i18n";
import { PATHS } from "@/lib/seo";
import {
  acceptCompanyTerms,
  askRemoval,
  confirmCompanyPrices,
  hideCompanyPrices,
  saveCompanyContacts,
  saveCompanyPrices,
} from "../actions";

export const metadata: Metadata = { title: t("account.home.title") };
export const instant = false;

export default async function DashboardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { user, access } = await requireCompany((await params).slug);
  const db = accountDb();
  const detail = (await getCompanyDetail(db, access.id)) ?? notFound();
  const { company, products } = detail;
  const slug = <input type="hidden" name="slug" value={company.slug} />;

  const header = (
    <header className="flex flex-col gap-1">
      <Link href="/minu" prefetch={false} className="text-sm underline">
        {t("account.back")}
      </Link>
      <h1 className={HEADING}>{company.name}</h1>
      {!access.hidden && (
        <Link href={PATHS.company(company.slug)} prefetch={false} className="text-sm underline">
          {t("account.view")}
        </Link>
      )}
    </header>
  );

  if (access.status !== "claimed") {
    return (
      <>
        {header}
        <p>
          {t(access.hidden ? "account.hidden" : "account.notClaimed")}{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
            {CONTACT_EMAIL}
          </a>
        </p>
      </>
    );
  }

  const removal = (await openRemoval(db, company.id)) ? (
    <p role="status" className="rounded-lg border border-warn bg-warn-tint p-3 text-sm">
      {t("account.removal.pending")}
    </p>
  ) : (
    <details>
      <summary className={`cursor-pointer ${SUBHEADING}`}>{t("account.removal.heading")}</summary>
      <div className="flex flex-col gap-3 pt-3">
        <p className={HINT}>{t("account.removal.intro")}</p>
        <AdminForm
          action={askRemoval}
          buttons={
            <button type="submit" className={BUTTON}>
              {t("account.removal.send")}
            </button>
          }
        >
          {slug}
          <label className="flex flex-col gap-1 text-sm">
            {t("account.removal.reason")}
            <textarea name="reason" rows={3} maxLength={1000} className={INPUT} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="confirm" />
            {t("account.removal.confirm")}
          </label>
          <FieldError name="confirm" />
        </AdminForm>
      </div>
    </details>
  );

  if (!access.termsAccepted) {
    return (
      <>
        {header}
        <p>{t("account.terms.intro")}</p>
        <Link href="/firmade-tingimused" target="_blank" prefetch={false} className="underline">
          {t("account.terms.read")}
        </Link>
        <AdminForm
          action={acceptCompanyTerms}
          buttons={
            <button type="submit" className={BUTTON}>
              {t("account.terms.accept")}
            </button>
          }
        >
          {slug}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="accept" />
            {t("account.terms.accept")}
          </label>
          <FieldError name="accept" />
        </AdminForm>
        {removal}
      </>
    );
  }

  const today = todayInTallinn();
  const rateDates = (await readRates(db, company.id)).rates.filter((r) => r.active).map((r) => r.confirmedAt);
  const priceAge = oldestPriceAge(detail, today, rateDates);
  // Rebuilt from the stored values when any of them changes, so new rows get their ids.
  const offerVersion = JSON.stringify([products, detail.prices]);

  return (
    <>
      {header}
      <BookingClashes slug={company.slug} clashes={await openClashes(db, company.id, new Date())} />
      <Completeness missing={missingParts(detail, today, await hasPhoto(db, company.id), rateDates)} />
      <StatsTable stats={await companyStats(db, company.id)} />
      {/* Reads the logged-in user itself. */}
      <Suspense>
        <StatsEmailToggle slug={company.slug} />
      </Suspense>
      <CalendarLink slug={company.slug} />
      <PhotoLink slug={company.slug} />
      <RatesLink slug={company.slug} />
      {!(await acceptedCurrentTerms(db, company.id, user.id)) && <NewTerms slug={company.slug} />}
      <BookingLinks slug={company.slug} readiness={await bookingReady(db, company.id, new Date())} />

      {priceAge !== null && (
        <section className="flex flex-col gap-2">
          <h2 className={SUBHEADING}>{t("account.prices.heading")}</h2>
          <p className={HINT}>
            {message("account.prices.age", { days: priceAge })} {t("account.prices.stale")}
          </p>
          <div className="flex flex-wrap gap-3">
            <AdminForm
              action={confirmCompanyPrices}
              buttons={
                <button type="submit" className={BUTTON}>
                  {t("account.prices.confirm")}
                </button>
              }
            >
              {slug}
            </AdminForm>
            <AdminForm
              action={hideCompanyPrices}
              buttons={
                <button type="submit" className={BUTTON}>
                  {t("account.prices.hide")}
                </button>
              }
            >
              {slug}
            </AdminForm>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("account.contacts.heading")}</h2>
        <AdminForm action={saveCompanyContacts}>
          {slug}
          <ContactFields company={company} />
        </AdminForm>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={SUBHEADING}>{t("account.offer.heading")}</h2>
        <AdminForm action={saveCompanyPrices} version={offerVersion}>
          {slug}
          <OfferFields detail={detail} />
        </AdminForm>
      </section>

      {removal}
    </>
  );
}
