/**
 * schema.org JSON-LD builders. Render the result with `serializeJsonLd`. Empty fields are left out,
 * and no calculated total for a customer request is ever included.
 */
import { priceDisplay, type LocalDate, type Money } from "@/lib/pricing";
import type { SeoCompany, SeoConfig, SeoFaq, SeoPlace } from "./types";
import { canonicalUrl, PATHS } from "./url";

const CONTEXT = "https://schema.org";
const HOME_NAME = "Avaleht";

export interface PriceSpecificationLd {
  "@type": "PriceSpecification";
  /** Euros with two decimals. */
  minPrice: string;
  priceCurrency: "EUR";
  valueAddedTaxIncluded: true;
}

export interface OfferLd {
  "@type": "Offer";
  itemOffered?: { "@type": "Service"; name: string };
  priceSpecification: PriceSpecificationLd;
}

export interface GeoCoordinatesLd {
  "@type": "GeoCoordinates";
  latitude: number;
  longitude: number;
}

export type AreaLd =
  | { "@type": "Place"; name: string }
  | { "@type": "GeoCircle"; geoMidpoint: GeoCoordinatesLd; geoRadius: number };

export interface LocalBusinessLd {
  "@context": typeof CONTEXT;
  "@type": "LocalBusiness";
  "@id": string;
  name: string;
  url: string;
  sameAs?: string[];
  address?: {
    "@type": "PostalAddress";
    streetAddress?: string;
    addressLocality?: string;
    addressRegion?: string;
    postalCode?: string;
    addressCountry: "EE";
  };
  geo?: GeoCoordinatesLd;
  telephone?: string;
  email?: string;
  areaServed?: AreaLd[];
  offers?: OfferLd[];
  aggregateRating?: {
    "@type": "AggregateRating";
    ratingValue: number;
    reviewCount: number;
    bestRating: 5;
    worstRating: 1;
  };
}

export interface BreadcrumbListLd {
  "@type": "BreadcrumbList";
  itemListElement: { "@type": "ListItem"; position: number; name: string; item: string }[];
}

export interface ItemListLd {
  "@type": "ItemList";
  itemListElement: { "@type": "ListItem"; position: number; url: string; item: { "@id": string } }[];
}

export interface FaqPageLd {
  "@type": "FAQPage";
  mainEntity: { "@type": "Question"; name: string; acceptedAnswer: { "@type": "Answer"; text: string } }[];
}

export interface GraphLd {
  "@context": typeof CONTEXT;
  "@graph": (BreadcrumbListLd | ItemListLd | FaqPageLd)[];
}

export interface WebSiteLd {
  "@context": typeof CONTEXT;
  "@type": "WebSite";
  "@id": string;
  name: string;
  url: string;
  inLanguage: "et";
}

/** Trimmed text, or undefined when there is nothing left. */
function text(value: string | undefined): string | undefined {
  return value?.trim() || undefined;
}

function list<T>(items: T[]): T[] | undefined {
  return items.length > 0 ? items : undefined;
}

/** Drops undefined values, so optional fields don't appear as keys at all. */
function defined<T extends object>(object: T): T {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined)) as T;
}

function businessId(slug: string, baseUrl: string): string {
  return `${canonicalUrl(PATHS.company(slug), baseUrl)}#business`;
}

function address(company: SeoCompany): LocalBusinessLd["address"] {
  const parts = defined({
    streetAddress: text(company.address?.streetAddress),
    addressLocality: text(company.address?.locality),
    addressRegion: text(company.address?.region),
    postalCode: text(company.address?.postalCode),
  });
  // A country on its own says nothing about where the company is.
  if (Object.keys(parts).length === 0) return undefined;
  return { "@type": "PostalAddress", ...parts, addressCountry: "EE" };
}

function coordinates(company: SeoCompany): GeoCoordinatesLd | undefined {
  const { geo } = company;
  if (!geo || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lon)) return undefined;
  return { "@type": "GeoCoordinates", latitude: geo.lat, longitude: geo.lon };
}

function areaServed(company: SeoCompany): AreaLd[] | undefined {
  const areas: AreaLd[] = (company.servedPlaces ?? [])
    .map(text)
    .filter((name) => name !== undefined)
    .map((name) => ({ "@type": "Place", name }));

  const midpoint = coordinates(company);
  const km = company.serviceRadiusKm;
  if (midpoint && km !== undefined && Number.isFinite(km) && km > 0) {
    areas.push({ "@type": "GeoCircle", geoMidpoint: midpoint, geoRadius: Math.round(km * 1000) });
  }
  return list(areas);
}

function priceSpecification(cents: Money | undefined): PriceSpecificationLd | undefined {
  if (cents === undefined || !Number.isSafeInteger(cents) || cents <= 0) return undefined;
  return {
    "@type": "PriceSpecification",
    minPrice: (cents / 100).toFixed(2),
    priceCurrency: "EUR",
    valueAddedTaxIncluded: true,
  };
}

/** A public price appears only when the page itself would show it (`priceDisplay`). */
function publicOffers(company: SeoCompany, now: LocalDate): OfferLd[] {
  const { fromPriceCents: amount, priceSourceUrl: source, priceCheckedAt: checkedAt } = company;
  if (amount === undefined || !source || !checkedAt) return [];
  const shown = priceDisplay({ priceStatus: "public_from", publicPrice: { amount, source, checkedAt } }, {}, now);
  const spec = shown.kind === "from" ? priceSpecification(shown.amount) : undefined;
  return spec ? [{ "@type": "Offer", priceSpecification: spec }] : [];
}

function productOffers(company: SeoCompany): OfferLd[] {
  return (company.products ?? []).flatMap((product): OfferLd[] => {
    const name = text(product.name);
    const spec = priceSpecification(product.fromPriceCents);
    return name && spec
      ? [{ "@type": "Offer", itemOffered: { "@type": "Service", name }, priceSpecification: spec }]
      : [];
  });
}

function offers(company: SeoCompany, now: LocalDate): OfferLd[] | undefined {
  switch (company.priceStatus) {
    case "public_from":
      return list(publicOffers(company, now));
    case "confirmed":
    case "bookable":
      return list(productOffers(company));
    default:
      return undefined;
  }
}

function aggregateRating({ rating }: SeoCompany): LocalBusinessLd["aggregateRating"] {
  if (!rating) return undefined;
  const { value, verifiedCount } = rating;
  if (!Number.isInteger(verifiedCount) || verifiedCount < 1) return undefined;
  if (!(value >= 1 && value <= 5)) return undefined;
  return { "@type": "AggregateRating", ratingValue: value, reviewCount: verifiedCount, bestRating: 5, worstRating: 1 };
}

/** `now` is today's date in Europe/Tallinn; it decides whether a public price is stale. */
export function companyJsonLd(company: SeoCompany, baseUrl: string, now: LocalDate): LocalBusinessLd {
  const sameAs = [company.websiteUrl, ...(company.socialUrls ?? [])].map(text).filter((url) => url !== undefined);

  return defined<LocalBusinessLd>({
    "@context": CONTEXT,
    "@type": "LocalBusiness",
    "@id": businessId(company.slug, baseUrl),
    name: company.name,
    url: canonicalUrl(PATHS.company(company.slug), baseUrl),
    sameAs: list([...new Set(sameAs)]),
    address: address(company),
    geo: coordinates(company),
    telephone: text(company.telephone),
    email: text(company.email),
    areaServed: areaServed(company),
    offers: offers(company, now),
    aggregateRating: aggregateRating(company),
  });
}

/** `companies` in the order the page shows them. */
export function townPageJsonLd(
  place: SeoPlace,
  companies: readonly Pick<SeoCompany, "slug">[],
  faqs: readonly SeoFaq[],
  baseUrl: string,
): GraphLd {
  const graph: GraphLd["@graph"] = [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: HOME_NAME, item: canonicalUrl(PATHS.home, baseUrl) },
        { "@type": "ListItem", position: 2, name: place.name, item: canonicalUrl(PATHS.place(place.slug), baseUrl) },
      ],
    },
  ];

  if (companies.length > 0) {
    graph.push({
      "@type": "ItemList",
      itemListElement: companies.map(({ slug }, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: canonicalUrl(PATHS.company(slug), baseUrl),
        item: { "@id": businessId(slug, baseUrl) },
      })),
    });
  }

  const questions = faqs.flatMap((faq): FaqPageLd["mainEntity"] => {
    const name = text(faq.question);
    const answer = text(faq.answer);
    return name && answer ? [{ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text: answer } }] : [];
  });
  if (questions.length > 0) graph.push({ "@type": "FAQPage", mainEntity: questions });

  return { "@context": CONTEXT, "@graph": graph };
}

export function websiteJsonLd({ baseUrl, siteName }: Pick<SeoConfig, "baseUrl" | "siteName">): WebSiteLd {
  const url = canonicalUrl(PATHS.home, baseUrl);
  return { "@context": CONTEXT, "@type": "WebSite", "@id": `${url}#website`, name: siteName, url, inLanguage: "et" };
}
