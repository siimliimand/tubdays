/**
 * A customer's booking, reached by the link in their email. Opening it changes nothing, because mail
 * scanners open links: a button does. For `widget`, `link` and `manual` bookings it names and links no
 * one but the booking's own company.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cancelRequest, verifyRequest } from "@/lib/booking/actions";
import { findByToken } from "@/lib/booking/customer";
import { localTime } from "@/lib/booking/notify";
import { effectiveStatus, nextStatus } from "@/lib/booking/status";
import { createDb } from "@/lib/db/client";
import { formatDate, formatEuro, message } from "@/lib/directory/format";
import { getBinding } from "@/lib/env";
import { t, type MessageKey } from "@/lib/i18n";
import { PATHS } from "@/lib/seo/url";

export const instant = false;
export const metadata: Metadata = {
  title: t("booking.status.title"),
  robots: { index: false, follow: false },
  // The path holds the customer's secret.
  referrer: "no-referrer",
};

const OUTCOMES = ["requested", "taken", "closed", "gone", "done", "cancelled", "kept"] as const;

interface Props {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ tulemus?: string | string[] }>;
}

const BUTTON = "min-h-11 self-start rounded-md bg-foreground px-5 py-2 font-medium text-background";

export default async function BookingStatusPage({ params, searchParams }: Props) {
  await connection();
  const { token } = await params;
  const found = (await findByToken(createDb(getBinding("DB")), token)) ?? notFound();
  const { row, company } = found;
  const now = new Date().getTime();
  const status = effectiveStatus(row, now);
  const { tulemus } = await searchParams;
  const outcome = OUTCOMES.find((value) => value === tulemus);
  const canVerify = nextStatus(row, "verify", now) !== null && row.startsAt > now;
  const canCancel = nextStatus(row, "cancelByCustomer", now) !== null;
  const delivered = row.fulfilment === "delivery";
  const { deliveryFrom, deliveryTo, pickupBy, rentalTerms, cancellationPolicy } = row.termsSnapshot;

  const facts: [MessageKey, string | null][] = [
    ["booking.email.label.product", row.priceSnapshot.productName],
    [
      delivered ? "booking.email.label.delivery" : "booking.email.label.collect",
      message("booking.email.window", { date: formatDate(row.startDate), from: deliveryFrom, to: deliveryTo }),
    ],
    [
      delivered ? "booking.email.label.pickup" : "booking.email.label.return",
      message("booking.email.by", { date: formatDate(row.endDate), time: pickupBy }),
    ],
    ["booking.email.label.address", row.address],
    ["booking.email.label.total", row.priceTotal === null ? null : formatEuro(row.priceTotal)],
    ["booking.email.label.name", row.customerName],
    ["booking.email.label.email", row.customerEmail],
    ["booking.email.label.phone", row.customerPhone],
    ["booking.email.label.reason", status === "cancelled_by_company" ? row.cancelReason : null],
  ];

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{message("booking.status.heading", { company: company.name })}</h1>
      {outcome && (
        <p role="status" className="rounded-lg border border-zinc-300 p-4 dark:border-zinc-700">
          {t(`booking.outcome.${outcome}`)}
        </p>
      )}
      <p className="font-medium">
        {t(status === "unverified" && !canVerify ? "booking.status.lapsed" : `booking.status.${status}`)}
        {status === "request" && row.expiresAt && ` ${message("booking.status.holdUntil", { until: localTime(row.expiresAt) })}`}
      </p>

      {canVerify && (
        <form action={verifyRequest} className="flex flex-col gap-2">
          <input type="hidden" name="token" value={token} />
          <button type="submit" className={BUTTON}>
            {t("booking.status.verify")}
          </button>
        </form>
      )}

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {facts
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-zinc-600 dark:text-zinc-400">{t(label)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      {row.priceSnapshot.lines.length > 0 && (
        <ul className="text-sm">
          {row.priceSnapshot.lines.map((line, i) => (
            <li key={i} className="flex justify-between gap-4">
              <span>{line.label}</span>
              <span>{formatEuro(line.total)}</span>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="company" className="flex flex-col gap-1">
        <h2 id="company" className="font-semibold">
          {company.name}
        </h2>
        {company.phone && <a href={`tel:${company.phone.replace(/\s/g, "")}`}>{company.phone}</a>}
        {company.email && <a href={`mailto:${company.email}`}>{company.email}</a>}
      </section>

      {(rentalTerms || cancellationPolicy) && (
        <details className="text-sm">
          <summary className="cursor-pointer">{t("booking.rentalTerms")}</summary>
          <p className="whitespace-pre-line">{rentalTerms}</p>
          <h3 className="mt-3 font-semibold">{t("booking.cancellationPolicy")}</h3>
          <p className="whitespace-pre-line">{cancellationPolicy}</p>
        </details>
      )}
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("booking.contract")}</p>

      {canCancel && (
        // Two steps, so that one stray tap doesn't cancel.
        <details>
          <summary className="cursor-pointer underline">{t("booking.status.cancel")}</summary>
          <form action={cancelRequest} className="mt-3 flex flex-col gap-2">
            <input type="hidden" name="token" value={token} />
            <button type="submit" className={BUTTON}>
              {t("booking.status.cancelConfirm")}
            </button>
          </form>
        </details>
      )}

      {/* A full page load, and only for the portal's own customers. */}
      {row.channel === "portal" && (
        <a href={PATHS.home} className="text-sm underline">
          {t("booking.status.home")}
        </a>
      )}
    </main>
  );
}
