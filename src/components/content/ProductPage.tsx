import Link from "next/link";
import { CompanyCard } from "@/components/company/CompanyCard";
import { Illustration } from "@/components/illustration/Illustration";
import { JsonLd } from "@/components/layout/JsonLd";
import { buttonClass } from "@/components/ui/Button";
import { PRODUCT_TEXTS } from "@/content/products";
import { productPageJsonLd } from "@/lib/content/jsonld";
import { companiesOffering, priceRange, productPagePrice, type ProductPageKey } from "@/lib/content/products";
import { formatEuro, message } from "@/lib/directory/format";
import type { Drawing } from "@/lib/directory/illustration";
import { SITE } from "@/lib/directory/site";
import type { DirectoryCompany } from "@/lib/directory/types";
import type { LocalDate } from "@/lib/pricing";
import type { SearchType } from "@/lib/search/constants";
import { EMPTY_QUERY, searchUrl } from "@/lib/search/params";
import { PATHS } from "@/lib/seo/url";
import { Breadcrumbs } from "./Breadcrumbs";

const DRAWINGS = { woodTub: "wood", electricTub: "electric", mobileSauna: "sauna" } as const satisfies Record<ProductPageKey, Drawing>;
const SEARCH = { woodTub: "wood_tub", electricTub: "electric", mobileSauna: "mobile_sauna" } as const satisfies Record<ProductPageKey, SearchType>;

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
      <header className="flex flex-col gap-5 rounded-xl bg-tint p-5 sm:flex-row-reverse sm:items-center sm:p-8">
        <Illustration drawing={DRAWINGS[page]} className="h-32 w-auto self-center sm:h-40" />
        <div className="flex flex-1 flex-col gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{heading}</h1>
          <p>{intro}</p>
          <Link
            href={searchUrl({ ...EMPTY_QUERY, type: SEARCH[page] })}
            prefetch={false}
            rel="nofollow"
            className={buttonClass("primary", "self-start")}
          >
            {message("content.product.search")}
          </Link>
        </div>
      </header>

      {list.length === 0 ? (
        <p>{message("content.product.empty")}</p>
      ) : (
        <section aria-labelledby="companies" className="flex flex-col gap-3">
          <h2 id="companies" className="text-xl font-bold">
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
          <p className="text-sm text-muted">
            <Link href={PATHS.ranking} className="underline">
              {message("directory.nav.ranking")}
            </Link>
          </p>
          <div>
            {list.map((company) => (
              <CompanyCard key={company.slug} company={company} price={productPagePrice(company, now, page)} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="faq" className="flex flex-col gap-3">
        <h2 id="faq" className="text-xl font-bold">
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
