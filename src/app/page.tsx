import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JsonLd } from "@/components/layout/JsonLd";
import { SearchBox } from "@/components/search/SearchBox";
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
    </main>
  );
}
