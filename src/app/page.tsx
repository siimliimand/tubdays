import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JsonLd } from "@/components/layout/JsonLd";
import { SearchBox } from "@/components/search/SearchBox";
import { publishedGuides } from "@/lib/content/guides";
import { PRODUCT_PAGE_KEYS } from "@/lib/content/products";
import { SITE, toMetadata } from "@/lib/directory/site";
import { PLACES, type PlaceType } from "@/lib/geo";
import { t } from "@/lib/i18n";
import { pageMeta, PATHS, websiteJsonLd } from "@/lib/seo";

export const metadata: Metadata = toMetadata(pageMeta("home", {}, SITE));

const GROUPS: [PlaceType, "directory.home.towns" | "directory.home.counties" | "directory.home.areas"][] = [
  ["town", "directory.home.towns"],
  ["county", "directory.home.counties"],
  ["area", "directory.home.areas"],
];

export default function Home() {
  const guides = publishedGuides();
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-12">
      <JsonLd data={websiteJsonLd(SITE)} />
      <div className="flex flex-col gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">{t("directory.home.heading")}</h1>
        <p className="max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">{t("directory.home.intro")}</p>
        <Suspense>
          <SearchBox />
        </Suspense>
      </div>
      <section aria-labelledby="products" className="flex flex-col gap-2">
        <h2 id="products" className="text-2xl font-semibold">
          {t("content.home.products")}
        </h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {PRODUCT_PAGE_KEYS.map((page) => (
            <li key={page}>
              <Link href={PATHS[page]} className="underline underline-offset-4">
                {t(`content.nav.${page}`)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="places" className="flex flex-col gap-4">
        <h2 id="places" className="text-2xl font-semibold">
          {t("directory.home.places")}
        </h2>
        {GROUPS.map(([type, title]) => (
          <div key={type} className="flex flex-col gap-2">
            <h3 className="font-semibold">{t(title)}</h3>
            <ul className="flex flex-wrap gap-x-4 gap-y-2">
              {PLACES.filter((place) => place.type === type).map((place) => (
                <li key={place.slug}>
                  <Link href={PATHS.place(place.slug)} className="underline underline-offset-4">
                    {place.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {guides.length > 0 && (
        <section aria-labelledby="guides" className="flex flex-col gap-2">
          <h2 id="guides" className="text-2xl font-semibold">
            {t("content.guides.heading")}
          </h2>
          <ul className="flex flex-col gap-2">
            {guides.map((guide) => (
              <li key={guide.slug}>
                <Link href={PATHS.guide(guide.slug)} className="underline underline-offset-4">
                  {guide.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p>
        {t("content.home.companies")}{" "}
        <Link href={PATHS.forCompanies} className="underline underline-offset-4">
          {t("content.nav.forCompanies")}
        </Link>
      </p>
    </main>
  );
}
