/** Estonian titles and descriptions. They move to the i18n dictionary when other languages are added. */
import type { PageDataByKind, PageKind, SeoConfig, SeoPlace } from "./types";
import { canonicalUrl, isNoindexUrl, PATHS } from "./url";

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  robots: "index, follow" | "noindex, follow";
}

interface Template {
  path: string;
  title: string;
  description: string;
  noindex?: boolean;
}

/** Shortens at a word boundary and ends with "…"; a single over-long word is cut where it is. */
export function truncate(text: string, max: number): string {
  const chars = Array.from(text.trim().replace(/\s+/g, " "));
  if (chars.length <= max) return chars.join("");
  // One place is kept for the ellipsis. The extra character shows whether a word ends exactly there.
  const head = chars.slice(0, max).join("");
  const lastSpace = head.lastIndexOf(" ");
  const cut = lastSpace > 0 ? head.slice(0, lastSpace) : chars.slice(0, max - 1).join("");
  return `${cut.replace(/[\s,.:;|–-]+$/, "")}…`;
}

function placeTemplate({ place, companyCount }: { place: SeoPlace; companyCount: number }): Template {
  const title = place.nameIn ? `Tünni rent ${place.nameIn}` : `Tünni rent – ${place.name}`;
  const one = companyCount === 1;
  return {
    path: PATHS.place(place.slug),
    title: companyCount > 0 ? `${title} – ${companyCount} ${one ? "firma" : "firmat"}` : title,
    description:
      companyCount > 0
        ? `Piirkonda ${place.name} teenindab ${companyCount} ${one ? "rendifirma" : "rendifirmat"}. ` +
          "Võrdle kümblustünni rendi hindu, tarnet ja kontakte."
        : `Kümblustünni rent piirkonnas ${place.name}. Võrdle hindu, tarnet ja kontakte.`,
  };
}

const TEMPLATES: { [K in PageKind]: (data: PageDataByKind[K]) => Template } = {
  home: () => ({
    path: PATHS.home,
    title: "Kümblustünni rent Eestis",
    description: "Võrdle Eesti tünnirendi firmasid: hinnad, teeninduspiirkonnad ja kontaktid ühes kohas.",
  }),
  search: () => ({
    path: PATHS.search,
    title: "Otsi tünnirenti",
    description: "Leia kümblustünni rendifirmad, kes toovad tünni sinu asukohta.",
    noindex: true,
  }),
  town: placeTemplate,
  county: placeTemplate,
  company: ({ company }) => ({
    path: PATHS.company(company.slug),
    title: `${company.name} – tünni rent`,
    description: [
      `${company.name}: kümblustünni rent.`,
      company.address?.locality ? `Asukoht: ${company.address.locality}.` : "",
      "Teeninduspiirkond, tooted ja kontaktid.",
    ]
      .filter(Boolean)
      .join(" "),
    noindex: (company.visibility ?? "public") !== "public",
  }),
  priceGuide: () => ({
    path: PATHS.priceGuide,
    title: "Tünni rendi hinnad Eestis",
    description: "Kui palju maksab kümblustünni rent? Ülevaade rendi-, transpordi- ja lisatasudest Eestis.",
  }),
  ranking: () => ({
    path: PATHS.ranking,
    title: "Kuidas järjestame rendifirmasid",
    description: "Selgitus, mille alusel tünnirendi firmad portaalis järjestatakse.",
  }),
  legal: ({ path, title, description }) => ({ path, title, description }),
};

export function pageMeta<K extends PageKind>(kind: K, data: PageDataByKind[K], config: SeoConfig): PageMeta {
  const build: (data: PageDataByKind[K]) => Template = TEMPLATES[kind];
  const template = build(data);
  const url = data.url ?? template.path;
  const noindex = template.noindex || isNoindexUrl(url, config.baseUrl);

  // The site name is added only when it fits; the page's own words matter more.
  const branded = `${template.title} | ${config.siteName}`;

  return {
    title: Array.from(branded).length <= TITLE_MAX ? branded : truncate(template.title, TITLE_MAX),
    description: truncate(template.description, DESCRIPTION_MAX),
    canonical: canonicalUrl(url, config.baseUrl),
    robots: noindex ? "noindex, follow" : "index, follow",
  };
}
