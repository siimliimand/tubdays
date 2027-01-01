import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JsonLd } from "@/components/layout/JsonLd";
import { CompanyMap } from "@/components/map/CompanyMap";
import { HomeSearch } from "@/components/search/HomeSearch";
import { buttonClass } from "@/components/ui/Button";
import { publishedGuides } from "@/lib/content/guides";
import { getDirectoryCompanies, priceFor } from "@/lib/directory";
import { priceLabel } from "@/lib/directory/format";
import { SITE, toMetadata } from "@/lib/directory/site";
import { estonianDate } from "@/lib/directory/today";
import { placesByRegion } from "@/lib/geo/regions";
import { t } from "@/lib/i18n";
import { pageMeta, PATHS, websiteJsonLd } from "@/lib/seo";
import { getTilesUrl } from "@/lib/tiles/url";

export const metadata: Metadata = toMetadata(pageMeta("home", {}, SITE));

const MAP = "h-100 w-full lg:h-full";

export default function Home() {
  const guides = publishedGuides();
  return (
    <main className="flex w-full flex-1 flex-col">
      <JsonLd data={websiteJsonLd(SITE)} />
      <div className="grid lg:min-h-176 lg:grid-cols-[minmax(0,35rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5 px-4 py-8 lg:px-8 lg:py-12">
          <h1 className="text-4xl font-bold tracking-tight text-balance lg:text-5xl">{t("directory.home.heading")}</h1>
          <p className="text-lg text-muted">{t("directory.home.intro")}</p>
          <HomeSearch />
        </div>
        <Suspense fallback={<div className={`bg-tint ${MAP}`} />}>
          <HomeMap />
        </Suspense>
      </div>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 pt-12 lg:px-8">
        <section aria-labelledby="places" className="flex flex-col gap-5">
          <h2 id="places" className="text-2xl font-bold tracking-tight lg:text-3xl">
            {t("directory.home.places")}
          </h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {placesByRegion().map(({ region, places }) => (
              <div key={region}>
                <h3 className="font-bold">{t(`directory.home.region.${region}`)}</h3>
                <ul className="grid grid-cols-2 gap-x-4 lg:grid-cols-1">
                  {places.map((place) => (
                    <li key={place.slug}>
                      {/* Forty links: fetching each page ahead would cost more than the page itself. */}
                      <Link
                        href={PATHS.place(place.slug)}
                        prefetch={false}
                        className="flex min-h-11 items-center underline-offset-4 hover:underline lg:min-h-9"
                      >
                        {place.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {guides.length > 0 && (
          <section aria-labelledby="guides" className="flex flex-col gap-2">
            <h2 id="guides" className="text-2xl font-bold tracking-tight">
              {t("content.guides.heading")}
            </h2>
            <ul>
              {guides.map((guide) => (
                <li key={guide.slug}>
                  <Link href={PATHS.guide(guide.slug)} className="flex min-h-11 items-center underline-offset-4 hover:underline">
                    {guide.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section
          aria-labelledby="companies"
          className="flex flex-col items-start gap-4 rounded-xl bg-tint p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
        >
          <div>
            <h2 id="companies" className="text-xl font-bold">
              {t("content.home.companies")}
            </h2>
            <p className="text-muted">{t("content.home.companiesText")}</p>
          </div>
          <Link href={PATHS.forCompanies} className={buttonClass("secondary", "shrink-0")}>
            {t("content.home.companiesLink")}
          </Link>
        </section>
      </div>
    </main>
  );
}

/** Every public company, each with the same marker. The search above works without it. */
async function HomeMap() {
  const companies = await getDirectoryCompanies();
  const now = estonianDate();
  return (
    <CompanyMap
      className={MAP}
      tilesUrl={getTilesUrl()}
      markers={companies.map((company) => ({
        id: company.slug,
        name: company.name,
        ...company.base,
        label: priceLabel(priceFor(company, now)),
      }))}
    />
  );
}
