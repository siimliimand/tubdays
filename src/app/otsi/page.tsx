import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CompanyCard } from "@/components/company/CompanyCard";
import { SearchMetrics } from "@/components/metrics/SearchMetrics";
import { MapPanel } from "@/components/search/MapPanel";
import { SearchBox } from "@/components/search/SearchBox";
import { SearchFilters } from "@/components/search/SearchFilters";
import { availabilityBySlug } from "@/lib/calendar/queries";
import { createDb } from "@/lib/db/client";
import { getDirectoryCompanies, priceFor, rankCompanies } from "@/lib/directory";
import { SITE, toMetadata } from "@/lib/directory/site";
import { estonianDate } from "@/lib/directory/today";
import { getBinding } from "@/lib/env";
import { estimatesFor } from "@/lib/estimate";
import { message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import { EMPTY_QUERY, parseSearchParams, searchUrl } from "@/lib/search/params";
import { searchResults, withAvailability } from "@/lib/search/results";
import { pageMeta, PATHS } from "@/lib/seo";
import { getTilesUrl } from "@/lib/tiles/url";

/** `noindex`, from the `search` template. */
export const metadata: Metadata = toMetadata(pageMeta("search", {}, SITE));

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="text-3xl font-semibold tracking-tight">{t("search.heading")}</h1>
      <Suspense fallback={<p role="status">{t("search.loading")}</p>}>
        <Search searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Search({ searchParams }: { searchParams: SearchParams }) {
  // Awaited first: everything after it, today's date and the tile file included, is per request.
  const params = await searchParams;
  const companies = await getDirectoryCompanies();
  const now = estonianDate();
  const query = parseSearchParams(params, now);
  const found = searchResults(rankCompanies(companies, query.point), query, (company) =>
    priceFor(company, now, query.type),
  );
  const range = query.date && { from: query.date, to: query.until ?? query.date };
  const { results, unknown } = range
    ? withAvailability(
        found,
        await availabilityBySlug(createDb(getBinding("DB")), range, new Date(), query.type),
        query.onlyFree,
      )
    : { results: found.map((result) => ({ ...result, availability: undefined })), unknown: 0 };
  const estimates = estimatesFor(companies, query, now);
  const filtered = results.length === 0 && companies.length > 0;

  return (
    <>
      {/* A new location, e.g. through the back button, resets the box. */}
      <SearchBox key={query.label ?? ""} initialPlace={query.label} />
      <p>
        {query.point ? (
          <>
            {t("search.location.current")} <strong>{query.label ?? t("search.location.unnamed")}</strong>
          </>
        ) : (
          t("search.location.none")
        )}
      </p>
      <SearchFilters query={query} today={now} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="lg:order-2">
          <MapPanel
            tilesUrl={getTilesUrl()}
            customerLocation={query.point && { lat: query.point.lat, lng: query.point.lng }}
            markers={results.map(({ company }) => ({ id: company.slug, name: company.name, ...company.base }))}
          />
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold" role="status">
            {results.length} {t(results.length === 1 ? "search.results.one" : "search.results.many")}
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {query.point && `${t("search.distanceNote")} `}
            <Link href={PATHS.ranking} className="underline underline-offset-4">
              {t("directory.nav.ranking")}
            </Link>
          </p>
          {query.onlyFree && unknown > 0 && <p className="text-sm">{message("calendar.search.unknown", { count: unknown })}</p>}
          {filtered && (
            <p>
              {t("search.results.noMatch")}{" "}
              <Link
                href={searchUrl({
                  ...EMPTY_QUERY,
                  label: query.label,
                  point: query.point,
                  sort: query.sort,
                  date: query.date,
                  until: query.until,
                })}
                className="underline underline-offset-4"
              >
                {t("search.results.clearFilters")}
              </Link>
            </p>
          )}
          {companies.length === 0 && <p>{t("search.results.empty")}</p>}
          <SearchMetrics query={query}>
            <ol className="flex flex-col gap-3">
              {results.map(({ company, price, distanceKm, covered, availability }) => (
                <li key={company.slug} data-availability={availability}>
                  <CompanyCard
                    company={company}
                    price={price}
                    distanceKm={distanceKm}
                    covered={covered}
                    availability={availability}
                    estimate={estimates.get(company.slug)}
                  />
                </li>
              ))}
            </ol>
          </SearchMetrics>
        </section>
      </div>
    </>
  );
}
