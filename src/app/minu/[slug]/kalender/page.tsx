import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminForm, Field } from "@/components/admin/form";
import { BUTTON, HEADING, HINT, INPUT, ROW, SUBHEADING } from "@/components/admin/styles";
import { MonthGrid } from "@/components/booking-setup/MonthGrid";
import { todayInTallinn } from "@/lib/admin/dates";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { asInstant, isOccupying, toLocal, type LocalMonth } from "@/lib/availability";
import { MAX_NOTE } from "@/lib/booking-setup/forms";
import { addMonths, monthDays, monthInterval, parseMonth } from "@/lib/booking-setup/month";
import { unitOccupancy } from "@/lib/booking-setup/occupancy";
import { listBlocks } from "@/lib/booking-setup/store";
import { formatDate } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import { isLocalDate, type LocalDate } from "@/lib/pricing";
import { blockDays, freeDays } from "./actions";

export const metadata: Metadata = { title: t("setup.links.kalender") };
export const instant = false;

const monthName = new Intl.DateTimeFormat("et-EE", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function BlocksPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { access } = await requireCompany((await params).slug);
  const dashboard = `/minu/${encodeURIComponent(access.slug)}`;
  // The dashboard says why nothing can be changed, or asks for the terms.
  if (!access.editable) redirect(dashboard);
  const query = await searchParams;
  const now = new Date();
  const today = todayInTallinn(now);
  const month = parseMonth(query.month) ?? (today.slice(0, 7) as LocalMonth);
  const interval = monthInterval(month);
  const instantNow = asInstant(now.getTime());

  const db = accountDb();
  const { units, occupancy } = await unitOccupancy(db, access.id, interval, instantNow);
  const active = units.filter((unit) => unit.active);
  const unit = active.find((u) => u.id === query.unit) ?? active[0];
  const blocks = unit ? await listBlocks(db, access.id, unit.id, interval) : [];
  const taken = occupancy.filter((item) => item.unitId === unit?.id && isOccupying(item, instantNow));
  const from = typeof query.from === "string" && isLocalDate(query.from) && query.from >= today ? query.from : "";

  const here = `${dashboard}/kalender`;
  const url = (next: { unit?: string; month?: string; from?: string }) =>
    `${here}?${new URLSearchParams({ unit: unit?.id ?? "", month, ...next })}`;
  const slug = <input type="hidden" name="slug" value={access.slug} />;

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={dashboard} prefetch={false} className="text-sm underline">
          {t("setup.back")}
        </Link>
        <h1 className={HEADING}>{t("setup.links.kalender")}</h1>
        <p className={HINT}>{t("setup.blocks.intro")}</p>
      </header>

      {!unit ? (
        <Link href={`${dashboard}/broneerimine#units`} prefetch={false} className="underline">
          {t("setup.blocks.noUnits")}
        </Link>
      ) : (
        <>
          <nav aria-label={t("setup.blocks.unit")}>
            <ul className="flex flex-wrap gap-2">
              {active.map((u) => (
                <li key={u.id}>
                  <Link
                    href={url({ unit: u.id })}
                    prefetch={false}
                    aria-current={u.id === unit.id ? "page" : undefined}
                    className="flex min-h-11 items-center rounded-lg border border-control px-4 font-semibold text-ink aria-[current]:bg-primary aria-[current]:text-white"
                  >
                    {u.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="flex items-center justify-between gap-3">
            <Link href={url({ month: addMonths(month, -1) })} prefetch={false} className="p-2 underline">
              {t("setup.blocks.previous")}
            </Link>
            <h2 className={SUBHEADING}>{monthName.format(new Date(`${month}-01T00:00:00Z`))}</h2>
            <Link href={url({ month: addMonths(month, 1) })} prefetch={false} className="p-2 underline">
              {t("setup.blocks.next")}
            </Link>
          </nav>

          <MonthGrid
            days={monthDays(month, blocks, taken)}
            today={today}
            selected={from}
            href={(date) => `${url({ from: date })}#block`}
          />

          <section id="block" className="flex flex-col gap-3">
            <h2 className={SUBHEADING}>{t("setup.blocks.add")}</h2>
            <AdminForm
              action={blockDays}
              // Empties the fields once the days are blocked, and takes over a tapped day.
              version={`${unit.id}:${from}:${blocks.length}`}
              buttons={
                <button type="submit" className={BUTTON}>
                  {t("setup.blocks.send")}
                </button>
              }
            >
              {slug}
              <input type="hidden" name="unit" value={unit.id} />
              <div className="grid grid-cols-2 gap-3">
                <Field name="from" label={t("setup.blocks.from")}>
                  <input name="from" type="date" min={today} className={INPUT} defaultValue={from} />
                </Field>
                <Field name="to" label={t("setup.blocks.to")}>
                  <input name="to" type="date" min={today} className={INPUT} defaultValue={from} />
                </Field>
              </div>
              <Field name="note" label={t("setup.blocks.note")}>
                <input name="note" className={INPUT} maxLength={MAX_NOTE} />
              </Field>
            </AdminForm>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className={SUBHEADING}>{t("setup.blocks.list")}</h2>
            {blocks.length === 0 && <p className={HINT}>{t("setup.blocks.none")}</p>}
            {blocks.map((block) => {
              const first = formatDate(toLocal(block.start).date as string as LocalDate);
              // The end is the midnight after the last day.
              const last = formatDate(toLocal(asInstant(block.end - 1)).date as string as LocalDate);
              return (
                <div key={block.id} className={`${ROW} flex flex-wrap items-center justify-between gap-2 pt-2`}>
                  <p className="text-sm">
                    {first === last ? first : `${first} – ${last}`}
                    {block.note && ` · ${block.note}`}
                  </p>
                  <AdminForm
                    action={freeDays}
                    buttons={
                      <button type="submit" className="self-start p-2 text-sm underline">
                        {t("setup.blocks.remove")}
                      </button>
                    }
                  >
                    {slug}
                    <input type="hidden" name="block" value={block.id} />
                  </AdminForm>
                </div>
              );
            })}
          </section>
        </>
      )}
    </>
  );
}
