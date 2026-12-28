import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminForm } from "@/components/admin/form";
import { BUTTON, HEADING, HINT, ROW, SUBHEADING } from "@/components/admin/styles";
import { FeedFields } from "@/components/calendar/FeedFields";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { readInventory } from "@/lib/booking-setup/store";
import { errorText } from "@/lib/calendar/errors";
import { listFeeds, type ListedFeed } from "@/lib/calendar/feeds";
import { MAX_FEEDS } from "@/lib/calendar/types";
import { formatDate, message } from "@/lib/directory/format";
import { estonianDate } from "@/lib/directory/today";
import { t } from "@/lib/i18n";
import { addCalendar, removeCalendar, saveCalendar } from "./actions";

export const metadata: Metadata = { title: t("calendar.heading") };
export const instant = false;

const SERVICES = ["google", "apple", "outlook", "other"] as const;

export default async function CalendarsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { access } = await requireCompany((await params).slug);
  const back = `/minu/${encodeURIComponent(access.slug)}`;
  // The dashboard says why, or asks for the terms.
  if (!access.editable) redirect(back);
  const db = accountDb();
  const [feeds, { products, units: stored }] = await Promise.all([
    listFeeds(db, access.id),
    readInventory(db, access.id),
  ]);
  const units = stored.map((unit) => ({
    ...unit,
    active: unit.active && products.some((product) => product.id === unit.productId && product.active),
  }));
  const inUse = units.filter((unit) => unit.active);
  const unassigned = inUse.length > 0 && feeds.some((feed) => !inUse.some((unit) => unit.id === feed.unitId));
  // With one tub and no calendar yet there is nothing to choose.
  const preselected = inUse.length === 1 && feeds.length === 0 ? inUse[0].id : "";
  const slug = <input type="hidden" name="slug" value={access.slug} />;

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={back} prefetch={false} className="text-sm underline">
          {t("calendar.back")}
        </Link>
        <h1 className={HEADING}>{t("calendar.heading")}</h1>
      </header>
      <p>{t("calendar.intro")}</p>
      <p>
        <strong>{t("calendar.onePerTub")}</strong>
      </p>

      <section className="flex flex-col gap-2">
        <h2 className={SUBHEADING}>{t("calendar.howTo.heading")}</h2>
        {SERVICES.map((service) => (
          <details key={service}>
            <summary className="cursor-pointer font-medium">{t(`calendar.howTo.${service}.title`)}</summary>
            <p className="pt-1 text-sm">{t(`calendar.howTo.${service}.text`)}</p>
          </details>
        ))}
        <p className={HINT}>{t("calendar.howTo.secret")}</p>
      </section>

      {unassigned && (
        <p role="status" className="rounded border border-amber-500 p-3 text-sm">
          {t("setup.feed.unassigned")}
        </p>
      )}

      {feeds.map((feed) => (
        <article key={feed.id} className={`${ROW} flex flex-col gap-3 pt-4`}>
          <h2 className={SUBHEADING}>{feed.label}</h2>
          <FeedStatus feed={feed} />
          <AdminForm action={saveCalendar} version={JSON.stringify(feed)}>
            {slug}
            <input type="hidden" name="feed" value={feed.id} />
            <FeedFields feed={feed} units={units} />
          </AdminForm>
          <AdminForm
            action={removeCalendar}
            buttons={
              <button type="submit" className="self-start text-sm underline">
                {t("calendar.remove")}
              </button>
            }
          >
            {slug}
            <input type="hidden" name="feed" value={feed.id} />
          </AdminForm>
        </article>
      ))}

      <section className={`${ROW} flex flex-col gap-3 pt-4`}>
        <h2 className={SUBHEADING}>{t("calendar.add.heading")}</h2>
        {feeds.length < MAX_FEEDS ? (
          <AdminForm
            action={addCalendar}
            // Empties the fields once a calendar is added.
            version={String(feeds.length)}
            buttons={
              <button type="submit" className={BUTTON}>
                {t("calendar.add.send")}
              </button>
            }
          >
            {slug}
            <FeedFields units={units} unitId={preselected} />
          </AdminForm>
        ) : (
          <p>{t("calendar.error.limit")}</p>
        )}
      </section>
    </>
  );
}

function FeedStatus({ feed }: { feed: ListedFeed }) {
  const read = feed.lastSuccessAt && formatDate(estonianDate(new Date(feed.lastSuccessAt)));
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className={HINT}>
        {feed.urlHost} · {read ? message("calendar.status.read", { date: read }) : t("calendar.status.never")}
      </p>
      {feed.errorCode && (
        <p role="alert" className="text-red-600">
          {errorText(feed.errorCode)}
        </p>
      )}
      {feed.hasWarnings && <p className="text-amber-700 dark:text-amber-400">{t("calendar.status.warnings")}</p>}
    </div>
  );
}
