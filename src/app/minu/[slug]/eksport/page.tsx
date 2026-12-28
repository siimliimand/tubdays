import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminForm } from "@/components/admin/form";
import { HEADING, HINT, ROW, SUBHEADING } from "@/components/admin/styles";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { companyUnits, listExports } from "@/lib/calendar-export/links";
import { formatDate, message } from "@/lib/directory/format";
import { estonianDate } from "@/lib/directory/today";
import { t } from "@/lib/i18n";
import { removeLink } from "./actions";
import { NewLinkForm } from "./NewLinkForm";

export const metadata: Metadata = { title: t("export.heading") };
export const instant = false;

const SERVICES = ["google", "apple", "outlook"] as const;

const day = (at: string) => formatDate(estonianDate(new Date(at)));

export default async function ExportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { access } = await requireCompany((await params).slug);
  const back = `/minu/${encodeURIComponent(access.slug)}`;
  // The dashboard says why, or asks for the terms.
  if (!access.editable) redirect(back);
  const db = accountDb();
  const [units, links] = await Promise.all([companyUnits(db, access.id), listExports(db, access.id)]);

  const scopes = [
    { unitId: null, name: t("export.company") },
    ...units.map((unit) => ({ unitId: unit.id, name: `${unit.productName}: ${unit.name}` })),
  ];

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={back} prefetch={false} className="text-sm underline">
          {t("calendar.back")}
        </Link>
        <h1 className={HEADING}>{t("export.heading")}</h1>
      </header>
      <p>{t("export.intro")}</p>
      <p>
        <strong>{t("export.delay")}</strong>
      </p>
      <p className={HINT}>{t("export.secret")}</p>

      <section className="flex flex-col gap-2">
        <h2 className={SUBHEADING}>{t("export.howTo.heading")}</h2>
        {SERVICES.map((service) => (
          <details key={service}>
            <summary className="cursor-pointer font-medium">{t(`calendar.howTo.${service}.title`)}</summary>
            <p className="pt-1 text-sm">{t(`export.howTo.${service}`)}</p>
          </details>
        ))}
      </section>

      {scopes.map(({ unitId, name }) => {
        const link = links.find((found) => found.unitId === unitId);
        return (
          <article key={unitId ?? ""} className={`${ROW} flex flex-col gap-3 pt-4`}>
            <h2 className={SUBHEADING}>{name}</h2>
            <p className={HINT}>
              {link
                ? [
                    message("export.created", { date: day(link.createdAt) }),
                    link.lastFetchedAt
                      ? message("export.fetched", { date: day(link.lastFetchedAt) })
                      : t("export.neverFetched"),
                  ].join(" · ")
                : t("export.none")}
            </p>
            <NewLinkForm slug={access.slug} unitId={unitId} replaces={Boolean(link)} />
            {link && (
              <AdminForm
                action={removeLink}
                buttons={
                  <button type="submit" className="self-start text-sm underline">
                    {t("export.remove")}
                  </button>
                }
              >
                <input type="hidden" name="slug" value={access.slug} />
                <input type="hidden" name="link" value={link.id} />
              </AdminForm>
            )}
          </article>
        );
      })}
    </>
  );
}
