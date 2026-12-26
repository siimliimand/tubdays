import type { Metadata } from "next";
import { getDirectoryCompanies } from "@/lib/directory";
import { formatEuro, message } from "@/lib/directory/format";
import { priceSummaries } from "@/lib/directory/guide";
import { SITE, toMetadata } from "@/lib/directory/site";
import { estonianDate } from "@/lib/directory/today";
import { pageMeta } from "@/lib/seo";

export const instant = false;

export const metadata: Metadata = toMetadata(pageMeta("priceGuide", {}, SITE));

export default async function PriceGuidePage() {
  const companies = await getDirectoryCompanies();
  const summaries = priceSummaries(companies, estonianDate());

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8">
      <h1 className="text-3xl font-semibold tracking-tight">{message("directory.guide.heading")}</h1>
      <p>{message("directory.guide.intro")}</p>
      {summaries.length === 0 ? (
        <p>{message("directory.guide.tooFew")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr>
                {(["type", "companies", "min", "median", "max"] as const).map((column) => (
                  <th key={column} scope="col" className="border-b py-2 pr-4">
                    {message(`directory.guide.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summaries.map(({ type, companies: count, min, median, max }) => (
                <tr key={type}>
                  <th scope="row" className="py-2 pr-4 font-normal">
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
      <p className="text-sm text-zinc-500">{message("directory.guide.method")}</p>
    </main>
  );
}
