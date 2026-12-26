import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HEADING, HINT, ROW, TABLE } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/auth";
import { createDb } from "@/lib/db/client";
import { readCompanies, readPlaceContent } from "@/lib/directory/read";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";
import { placeRows } from "@/lib/places-admin/places";

export const metadata: Metadata = { title: t("places.admin.nav") };

export default function PlacesPage() {
  return (
    <Suspense>
      <Places />
    </Suspense>
  );
}

async function Places() {
  await requireAdmin();
  const db = createDb(getBinding("DB"));
  const [companies, texts] = await Promise.all([readCompanies(db), readPlaceContent(db)]);

  return (
    <>
      <h1 className={HEADING}>{t("places.admin.nav")}</h1>
      <p className={HINT}>{t("places.admin.hint")}</p>
      <table className={TABLE}>
        <thead>
          <tr>
            <th>{t("places.admin.place")}</th>
            <th>{t("places.admin.type")}</th>
            <th>{t("places.admin.companies")}</th>
            <th>{t("places.admin.text")}</th>
          </tr>
        </thead>
        <tbody>
          {placeRows(companies, texts).map(({ place, companyCount, hasText }) => (
            <tr key={place.slug} className={ROW}>
              <td>
                <Link href={`/admin/places/${place.slug}`} prefetch={false} className="underline">
                  {place.name}
                </Link>
              </td>
              <td>{t(`places.type.${place.type}`)}</td>
              <td>{companyCount}</td>
              <td>{t(hasText ? "places.admin.hasText" : "places.admin.noText")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
