import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminForm, Field } from "@/components/admin/form";
import { HEADING, HINT, INPUT, SUBHEADING } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { createDb } from "@/lib/db/client";
import { formatEuro, message } from "@/lib/directory/format";
import { readCompanies, readPlaceContent } from "@/lib/directory/read";
import { estonianDate } from "@/lib/directory/today";
import { getBinding } from "@/lib/env";
import { PLACES } from "@/lib/geo";
import { t } from "@/lib/i18n";
import { placeFacts } from "@/lib/places-admin/places";
import { MAX_TEXT_LENGTH } from "@/lib/places-admin/rules";
import { PATHS } from "@/lib/seo";
import { savePlaceText } from "../actions";

export const metadata: Metadata = { title: t("places.admin.nav") };

const GUIDE = ["local", "delivery", "season", "facts", "own", "true"] as const;

type Params = Promise<{ slug: string }>;

export default function PlaceTextPage({ params }: { params: Params }) {
  return (
    <Suspense>
      <PlaceText params={params} />
    </Suspense>
  );
}

async function PlaceText({ params }: { params: Params }) {
  await requireAdmin();
  const { slug } = await params;
  const place = PLACES.find((p) => p.slug === slug);
  if (!place) notFound();

  const db = createDb(getBinding("DB"));
  const [companies, texts] = await Promise.all([readCompanies(db), readPlaceContent(db)]);
  const facts = placeFacts(companies, place, estonianDate());

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/admin/places" prefetch={false} className="text-sm underline">
          {t("places.admin.back")}
        </Link>
        <h1 className={HEADING}>{place.name}</h1>
        <p className={HINT}>
          {t(`places.type.${place.type}`)} ·{" "}
          <Link href={PATHS.place(place.slug)} prefetch={false} className="underline">
            {t("places.admin.view")}
          </Link>
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_18rem] md:items-start">
        <AdminForm action={savePlaceText}>
          <input type="hidden" name="slug" value={place.slug} />
          <Field name="text" label={t("places.admin.textLabel")}>
            <textarea
              name="text"
              rows={16}
              maxLength={MAX_TEXT_LENGTH}
              defaultValue={texts[place.slug] ?? ""}
              className={INPUT}
            />
          </Field>
          <p className={HINT}>{t("places.admin.textHint")}</p>
        </AdminForm>

        <aside className="flex flex-col gap-6 text-sm">
          <section className="flex flex-col gap-2">
            <h2 className={SUBHEADING}>{t("places.facts.heading")}</h2>
            {facts.companyCount === 0 ? (
              <p>{t("places.facts.empty")}</p>
            ) : (
              <ul className="flex flex-col gap-1">
                <li>{message("places.facts.companies", { count: facts.companyCount })}</li>
                <li>
                  {facts.lowestPrice === undefined
                    ? t("places.facts.noPrice")
                    : message("places.facts.lowestPrice", { price: formatEuro(facts.lowestPrice) })}
                </li>
                {facts.nearest && <li>{message("places.facts.nearest", facts.nearest)}</li>}
                <li>{message("places.facts.selfPickup", { count: facts.selfPickupCount })}</li>
              </ul>
            )}
          </section>
          <section className="flex flex-col gap-2">
            <h2 className={SUBHEADING}>{t("places.guide.heading")}</h2>
            <ul className="flex list-disc flex-col gap-1 pl-4">
              {GUIDE.map((point) => (
                <li key={point}>{t(`places.guide.${point}`)}</li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
