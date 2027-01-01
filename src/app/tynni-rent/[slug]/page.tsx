import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CompanyCard } from "@/components/company/CompanyCard";
import { JsonLd } from "@/components/layout/JsonLd";
import { CompanyMap } from "@/components/map/CompanyMap";
import { buttonClass } from "@/components/ui/Button";
import { getDirectoryCompanies, getPlaceContent, priceFor, type RankedCompany } from "@/lib/directory";
import { formatEuro, message, priceLabel } from "@/lib/directory/format";
import { companiesServing, resolvePlace } from "@/lib/directory/places";
import { SITE, toMetadata } from "@/lib/directory/site";
import { estonianDate } from "@/lib/directory/today";
import type { Place } from "@/lib/geo";
import { pageMeta, PATHS, townPageJsonLd } from "@/lib/seo";
import { EMPTY_QUERY, searchUrl } from "@/lib/search/params";
import { getTilesUrl } from "@/lib/tiles/url";

// No Suspense above the lookup, so that redirects and unknown places get the right status code.
export const instant = false;

interface Props {
  params: Promise<{ slug: string }>;
}

async function load({ params }: Props): Promise<{ place: Place; serving: RankedCompany[] }> {
  const found = resolvePlace((await params).slug);
  if (!found) notFound();
  if ("redirect" in found) permanentRedirect(PATHS.place(found.redirect));
  return { place: found.place, serving: companiesServing(await getDirectoryCompanies(), found.place) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { place, serving } = await load(props);
  const kind = place.type === "county" ? "county" : "town";
  const meta = pageMeta(kind, { place, companyCount: serving.length }, SITE);
  // A page without companies is too thin to index.
  return toMetadata(serving.length > 0 ? meta : { ...meta, robots: "noindex, follow" });
}

export default async function PlacePage(props: Props) {
  const { place, serving } = await load(props);
  const content = await getPlaceContent(place.slug);
  const now = estonianDate();
  const priced = serving.map((ranked) => ({ ...ranked, price: priceFor(ranked.company, now) }));
  const lowest = Math.min(...priced.flatMap(({ price }) => (price.kind === "from" ? [price.amount] : [])));
  const nearest = [...serving].sort((a, b) => a.distanceKm! - b.distanceKm!)[0];

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-6 lg:px-8 lg:py-8">
      <JsonLd data={townPageJsonLd(place, serving.map((r) => r.company), [], SITE.baseUrl)} />
      <nav aria-label="breadcrumb" className="text-sm text-muted">
        <Link href={PATHS.home} className="underline">
          {message("directory.nav.home")}
        </Link>{" "}
        / <span aria-current="page">{place.name}</span>
      </nav>
      <h1 className="text-3xl font-bold tracking-tight">
        {message("directory.place.heading", { place: place.name })}
      </h1>

      {serving.length === 0 ? (
        <p>{message("directory.place.empty")}</p>
      ) : (
        <ul className="text-muted">
          <li>{message("directory.place.count", { count: serving.length })}</li>
          {Number.isFinite(lowest) && (
            <li>{message("directory.place.lowestPrice", { price: formatEuro(lowest) })}</li>
          )}
          <li>
            {message("directory.place.nearest", {
              name: nearest.company.name,
              km: Math.round(nearest.distanceKm!),
            })}
          </li>
        </ul>
      )}
      <Link
        href={searchUrl({ ...EMPTY_QUERY, label: place.name, point: { lat: place.lat, lng: place.lng, countyCode: place.countyCode } })}
        prefetch={false}
        rel="nofollow"
        className={buttonClass("primary", "self-start")}
      >
        {message("directory.place.dates")}
      </Link>
      {content && <p className="max-w-3xl whitespace-pre-line">{content}</p>}

      {serving.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="companies">
            <h2 id="companies" className="pb-3 text-xl font-bold">
              {message("directory.place.list")}
            </h2>
            {priced.map(({ company, price, distanceKm, covered }) => (
              <CompanyCard
                key={company.slug}
                company={company}
                price={price}
                distanceKm={distanceKm}
                covered={covered}
              />
            ))}
          </section>
          <CompanyMap
            className="-mx-4 h-80 lg:sticky lg:top-4 lg:mx-0 lg:h-[calc(100vh-2rem)] lg:overflow-hidden lg:rounded-xl"
            tilesUrl={getTilesUrl()}
            markers={priced.map(({ company, price }) => ({
              id: company.slug,
              name: company.name,
              ...company.base,
              label: priceLabel(price),
            }))}
          />
        </div>
      )}
    </main>
  );
}
