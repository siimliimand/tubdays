import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { getDirectoryCompanies } from "@/lib/directory";
import { formatEuro, message } from "@/lib/directory/format";
import { priceSummaries } from "@/lib/directory/guide";
import { SITE, toMetadata } from "@/lib/directory/site";
import { estonianDate } from "@/lib/directory/today";
import { pageMeta, PATHS } from "@/lib/seo";

export const instant = false;

export const metadata: Metadata = toMetadata(pageMeta("priceGuide", {}, SITE));

export default async function PriceGuidePage() {
  const companies = await getDirectoryCompanies();
  const summaries = priceSummaries(companies, estonianDate());

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight">{message("directory.guide.heading")}</h1>
      <p>{message("directory.guide.intro")}</p>
      {summaries.length === 0 ? (
        <p>{message("directory.guide.tooFew")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums sm:text-base">
            <thead>
              <tr>
                {(["type", "companies", "min", "median", "max"] as const).map((column) => (
                  <th key={column} scope="col" className="border-b border-line py-2 pr-2 text-xs text-muted sm:pr-4 sm:text-sm">
                    {message(`directory.guide.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summaries.map(({ type, companies: count, min, median, max }) => (
                <tr key={type} className="border-b border-line">
                  <th scope="row" className="py-3 pr-2 font-semibold sm:pr-4">
                    {message(`directory.product.${type}`)}
                  </th>
                  <td className="pr-4">{count}</td>
                  <td className="pr-4">{formatEuro(min)}</td>
                  <td className="pr-4">{formatEuro(median)}</td>
                  <td>{formatEuro(max)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-muted">{message("directory.guide.method")}</p>
      <Link href={PATHS.search} className={buttonClass("primary", "self-start")}>
        {message("directory.place.dates")}
      </Link>
    </main>
  );
}
