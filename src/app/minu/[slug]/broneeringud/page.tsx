/** A company's bookings: requests to answer first, then what is confirmed, then the rest. */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminForm, Field } from "@/components/admin/form";
import { BookingClashes } from "@/components/calendar-export/BookingClashes";
import { BUTTON, HEADING, HINT, INPUT, SUBHEADING } from "@/components/admin/styles";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { MAX_ADDRESS, MAX_NAME, MAX_NOTES, MAX_PHONE, MAX_REASON } from "@/lib/booking/form";
import { companyBookings, companyUnits, type ListedBooking } from "@/lib/booking/manage";
import { openClashes } from "@/lib/calendar-export/clashes";
import { localTime } from "@/lib/booking/notify";
import { effectiveStatus } from "@/lib/booking/status";
import { formatDate, formatEuro, message } from "@/lib/directory/format";
import { estonianDate } from "@/lib/directory/today";
import { t } from "@/lib/i18n";
import { addBooking, decide } from "./actions";

export const metadata: Metadata = { title: t("booking.dashboard.title") };
export const instant = false;

const OUTCOMES = ["done", "refused", "noReason"] as const;

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tulemus?: string | string[] }>;
}

export default async function BookingsPage({ params, searchParams }: Props) {
  const { access } = await requireCompany((await params).slug);
  const dashboard = `/minu/${encodeURIComponent(access.slug)}`;
  // The dashboard says why nothing can be changed, or asks for the terms.
  if (!access.editable) redirect(dashboard);
  const db = accountDb();
  const now = new Date();
  const [{ requests, confirmed, history }, units] = await Promise.all([
    companyBookings(db, access.id, now),
    companyUnits(db, access.id),
  ]);
  const { tulemus } = await searchParams;
  const outcome = OUTCOMES.find((value) => value === tulemus);
  const today = estonianDate(now);

  const decision = (row: ListedBooking, value: string, label: string, secondary = false) => (
    <form action={decide}>
      <input type="hidden" name="slug" value={access.slug} />
      <input type="hidden" name="id" value={row.id} />
      <button
        type="submit"
        name="decision"
        value={value}
        className={secondary ? "min-h-11 rounded border border-zinc-300 px-4 text-sm dark:border-zinc-700" : `${BUTTON} min-h-11`}
      >
        {label}
      </button>
    </form>
  );

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={dashboard} prefetch={false} className="text-sm underline">
          {t("booking.dashboard.back")}
        </Link>
        <h1 className={HEADING}>{t("booking.dashboard.title")}</h1>
      </header>
      {outcome && (
        <p role="status" className="rounded-lg border border-zinc-300 p-3 dark:border-zinc-700">
          {t(`booking.dashboard.${outcome}`)}
        </p>
      )}
      <BookingClashes slug={access.slug} clashes={await openClashes(db, access.id, now)} onBookingsPage />

      <Section title={t("booking.dashboard.requests")} empty={!requests.length}>
        {requests.map((row) => (
          <Booking key={row.id} row={row} now={now}>
            {row.expiresAt && (
              <p className="text-sm font-medium">
                {message("booking.dashboard.holdUntil", { until: localTime(row.expiresAt) })}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              {decision(row, "confirm", t("booking.dashboard.confirm"))}
              {decision(row, "decline", t("booking.dashboard.decline"), true)}
            </div>
          </Booking>
        ))}
      </Section>

      <Section title={t("booking.dashboard.confirmed")} empty={!confirmed.length}>
        {confirmed.map((row) => (
          <Booking key={row.id} row={row} now={now}>
            <details>
              <summary className="cursor-pointer text-sm underline">{t("booking.dashboard.cancel")}</summary>
              <form action={decide} className="mt-2 flex flex-col gap-2">
                <input type="hidden" name="slug" value={access.slug} />
                <input type="hidden" name="id" value={row.id} />
                <label className="flex flex-col gap-1 text-sm">
                  {t("booking.dashboard.reason")}
                  <input name="reason" required maxLength={MAX_REASON} className={INPUT} />
                </label>
                <button type="submit" name="decision" value="cancelByCompany" className={`${BUTTON} min-h-11`}>
                  {t("booking.dashboard.cancel")}
                </button>
              </form>
            </details>
          </Booking>
        ))}
      </Section>

      <section aria-labelledby="manual" className="flex flex-col gap-2">
        <h2 id="manual" className={SUBHEADING}>
          {t("booking.manual.heading")}
        </h2>
        <p className={HINT}>{t("booking.manual.intro")}</p>
        {units.length === 0 ? (
          <p>{t("booking.manual.noUnits")}</p>
        ) : (
          <AdminForm
            action={addBooking}
            // Emptied once a booking is added, so that it is not sent twice.
            version={String(confirmed.length)}
            buttons={
              <button type="submit" className={`${BUTTON} min-h-11`}>
                {t("booking.manual.submit")}
              </button>
            }
          >
            <input type="hidden" name="slug" value={access.slug} />
            <Field name="unitId" label={t("booking.manual.unit")}>
              <select name="unitId" className={INPUT}>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.productName}: {unit.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="startDate" label={t("booking.field.startDate")}>
              <input type="date" name="startDate" min={today} required className={INPUT} />
            </Field>
            <Field name="endDate" label={t("booking.field.endDate")}>
              <input type="date" name="endDate" min={today} required className={INPUT} />
            </Field>
            <Field name="fulfilment" label={t("booking.field.fulfilment")}>
              <select name="fulfilment" className={INPUT}>
                <option value="delivery">{t("booking.fulfilment.delivery")}</option>
                <option value="pickup">{t("booking.email.label.collect")}</option>
              </select>
            </Field>
            <Field name="address" label={t("booking.manual.address")}>
              <input name="address" maxLength={MAX_ADDRESS} className={INPUT} />
            </Field>
            <Field name="name" label={t("booking.field.name")}>
              <input name="name" maxLength={MAX_NAME} required className={INPUT} />
            </Field>
            <Field name="phone" label={t("booking.field.phone")}>
              <input type="tel" name="phone" maxLength={MAX_PHONE} className={INPUT} />
            </Field>
            <Field name="email" label={t("booking.field.email")}>
              <input type="email" name="email" className={INPUT} />
            </Field>
            <Field name="price" label={t("booking.manual.price")}>
              <input name="price" inputMode="decimal" className={INPUT} />
            </Field>
            <Field name="notes" label={t("booking.field.notes")}>
              <textarea name="notes" rows={3} maxLength={MAX_NOTES} className={INPUT} />
            </Field>
          </AdminForm>
        )}
      </section>

      <Section title={t("booking.dashboard.history")} empty={!history.length}>
        {history.map((row) => (
          <Booking key={row.id} row={row} now={now} />
        ))}
      </Section>
    </>
  );
}

function Section({ title, empty, children }: { title: string; empty: boolean; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className={SUBHEADING}>{title}</h2>
      {empty ? <p className={HINT}>{t("booking.dashboard.none")}</p> : <ul className="flex flex-col gap-3">{children}</ul>}
    </section>
  );
}

function Booking({ row, now, children }: { row: ListedBooking; now: Date; children?: React.ReactNode }) {
  const status = effectiveStatus(row, now.getTime());
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-zinc-300 p-3 dark:border-zinc-700">
      <p className="font-medium">
        {formatDate(row.startDate)} – {formatDate(row.endDate)} · {row.priceSnapshot.productName}
        {row.unitName && ` (${row.unitName})`}
      </p>
      <p className="text-sm">
        {t(`booking.state.${status}`)} · {t(`booking.channel.${row.channel}`)}
        {row.priceTotal !== null && ` · ${formatEuro(row.priceTotal)}`}
      </p>
      {row.customerName && (
        <p className="text-sm">
          {row.customerName}
          {row.customerPhone && (
            <>
              {" · "}
              <a href={`tel:${row.customerPhone.replace(/\s/g, "")}`} className="underline">
                {row.customerPhone}
              </a>
            </>
          )}
          {row.customerEmail && (
            <>
              {" · "}
              <a href={`mailto:${row.customerEmail}`} className="underline">
                {row.customerEmail}
              </a>
            </>
          )}
        </p>
      )}
      <p className="text-sm">
        {t(`booking.fulfilment.${row.fulfilment}`)}
        {row.address && `: ${row.address}`}
      </p>
      {row.notes && <p className="text-sm whitespace-pre-line">{row.notes}</p>}
      {status === "cancelled_by_company" && row.cancelReason && <p className="text-sm">{row.cancelReason}</p>}
      {children}
    </li>
  );
}
