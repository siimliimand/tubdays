import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CompanyCard } from "@/components/company/CompanyCard";
import { CompanyMap } from "@/components/map/CompanyMap";
import { SearchMetrics } from "@/components/metrics/SearchMetrics";
import { ResultsPlace } from "@/components/search/ResultsPlace";
import { SearchFilters } from "@/components/search/SearchFilters";
import { availabilityBySlug } from "@/lib/calendar/queries";
import { createDb } from "@/lib/db/client";
import { getDirectoryCompanies, priceFor, rankCompanies } from "@/lib/directory";
import { SITE, toMetadata } from "@/lib/directory/site";
import { estonianDate } from "@/lib/directory/today";
import { getBinding } from "@/lib/env";
import { estimatesFor } from "@/lib/estimate";
import { formatEuro, message, priceLabel } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import { companyUrl, EMPTY_QUERY, parseSearchParams, searchUrl } from "@/lib/search/params";
import { searchResults, withAvailability } from "@/lib/search/results";
import { pageMeta, PATHS } from "@/lib/seo";
import { getTilesUrl } from "@/lib/tiles/url";

/** `noindex`, from the `search` template. */
export const metadata: Metadata = toMetadata(pageMeta("search", {}, SITE));

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-3 px-4 pt-3 pb-8 lg:px-8 lg:pt-5">
      {/* The field and the results say it to the eye; the heading is for screen readers. */}
      <h1 className="sr-only">{t("search.heading")}</h1>
      <Suspense fallback={<p role="status" data-loading>
            {t("search.loading")}
          </p>}>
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

  const reasons = new Set([...estimates.values()].map(({ result }) => (result.ok ? undefined : result.reason)));
  // What the visitor can still add to see totals.
  const missing = !query.date && reasons.has("NO_DATE") ? "NO_DATE" : reasons.has("NO_PLACE") ? "NO_PLACE" : undefined;

  return (
    <>
      <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:gap-3">
        <div className="lg:w-96">
          {/* A new location, e.g. through the back button, resets the field. */}
          <ResultsPlace key={`${query.label} ${query.point?.lat} ${query.point?.lng}`} query={query} />
        </div>
        <SearchFilters query={query} today={now} />
      </div>

      <div className="grid items-start gap-x-8 gap-y-3 lg:grid-cols-2">
        <CompanyMap
          className="-mx-4 h-60 lg:sticky lg:top-4 lg:order-2 lg:mx-0 lg:h-[calc(100vh-2rem)] lg:overflow-hidden lg:rounded-xl"
          tilesUrl={getTilesUrl()}
          customerLocation={query.point && { lat: query.point.lat, lng: query.point.lng }}
          markers={results.map(({ company, price }) => {
            const estimate = estimates.get(company.slug)?.result;
            return {
              id: company.slug,
              name: company.name,
              ...company.base,
              label: estimate?.ok ? formatEuro(estimate.quote.total) : priceLabel(price),
            };
          })}
        />

        <section className="flex flex-col gap-1">
          <h2 className="text-lg font-bold" role="status">
            {results.length} {t(results.length === 1 ? "search.results.one" : "search.results.many")}
          </h2>
          {!query.point && <p className="text-sm text-muted">{t("search.location.none")}</p>}
          {query.point && missing && <p className="text-sm text-muted">{t(`estimate.reason.${missing}`)}</p>}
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
            <ol className="mt-2 border-b border-line">
              {results.map(({ company, price, distanceKm, covered, availability }) => (
                <li key={company.slug} data-availability={availability}>
                  <CompanyCard
                    company={company}
                    price={price}
                    distanceKm={distanceKm}
                    covered={covered}
                    availability={availability}
                    estimate={estimates.get(company.slug)}
                    href={companyUrl(company.slug, query)}
                  />
                </li>
              ))}
            </ol>
          </SearchMetrics>
          <p className="mt-3 text-sm text-muted">
            {query.point && `${t("search.distanceNote")} `}
            <Link href={PATHS.ranking} className="underline underline-offset-4">
              {t("directory.nav.ranking")}
            </Link>
          </p>
        </section>
      </div>
    </>
  );
}
