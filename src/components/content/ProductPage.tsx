import Link from "next/link";
import { CompanyCard } from "@/components/company/CompanyCard";
import { JsonLd } from "@/components/layout/JsonLd";
import { PRODUCT_TEXTS } from "@/content/products";
import { productPageJsonLd } from "@/lib/content/jsonld";
import { companiesOffering, priceRange, productPagePrice, type ProductPageKey } from "@/lib/content/products";
import { formatEuro, message } from "@/lib/directory/format";
import { SITE } from "@/lib/directory/site";
import type { DirectoryCompany } from "@/lib/directory/types";
import type { LocalDate } from "@/lib/pricing";
import { PATHS } from "@/lib/seo/url";
import { Breadcrumbs } from "./Breadcrumbs";

export function ProductPage({
  page,
  companies,
  now,
}: {
  page: ProductPageKey;
  companies: DirectoryCompany[];
  now: LocalDate;
}) {
  const { heading, intro, faqs } = PRODUCT_TEXTS[page];
  const offering = companiesOffering(companies, page);
  const list = offering.map(({ company }) => company);
  const range = priceRange(list, now, page);
  const crumb = { name: heading, path: PATHS[page] };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <JsonLd data={productPageJsonLd(crumb, list, faqs, SITE.baseUrl)} />
      <Breadcrumbs trail={[crumb]} />
      <h1 className="text-3xl font-semibold tracking-tight">{heading}</h1>
      <p>{intro}</p>

      {list.length === 0 ? (
        <p>{message("content.product.empty")}</p>
      ) : (
        <section aria-labelledby="companies" className="flex flex-col gap-3">
          <h2 id="companies" className="text-xl font-semibold">
            {message("directory.place.list")}
          </h2>
          {range && (
            <p>
              {message("content.product.priceRange", {
                min: formatEuro(range.min),
                max: formatEuro(range.max),
                count: range.companies,
              })}
            </p>
          )}
          <p className="text-sm text-zinc-500">
            <Link href={PATHS.ranking} className="underline">
              {message("directory.nav.ranking")}
            </Link>
          </p>
          {list.map((company) => (
            <CompanyCard key={company.slug} company={company} price={productPagePrice(company, now, page)} />
          ))}
        </section>
      )}
      <p>
        <Link href={PATHS.search} className="underline underline-offset-4">
          {message("content.product.search")}
        </Link>
      </p>

      <section aria-labelledby="faq" className="flex flex-col gap-3">
        <h2 id="faq" className="text-xl font-semibold">
          {message("content.faq")}
        </h2>
        {faqs.map(({ question, answer }) => (
          <div key={question}>
            <h3 className="font-semibold">{question}</h3>
            <p>{answer}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
