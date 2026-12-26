/**
 * Plain inputs of the SEO builders. They're independent of the database: callers map their rows to
 * these shapes. Amounts are integer euro cents, VAT included.
 */
import type { LocalDate, Money, PriceStatus } from "@/lib/pricing";

export interface SeoConfig {
  /** Origin of the portal, e.g. `https://tubdays.com`. */
  baseUrl: string;
  siteName: string;
  /** User agents that robots.txt allows by name. Must agree with Cloudflare AI Crawl Control. */
  aiCrawlers: readonly string[];
}

/** The search and answering crawlers from docs/07. Names change, so check them before launch. */
export const DEFAULT_AI_CRAWLERS: readonly string[] = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
];

export interface SeoGeoPoint {
  lat: number;
  lon: number;
}

export interface SeoAddress {
  streetAddress?: string;
  locality?: string;
  region?: string;
  postalCode?: string;
}

export interface SeoProduct {
  name: string;
  fromPriceCents?: Money;
}

export interface SeoCompany {
  slug: string;
  name: string;
  /** Defaults to `public`. Hidden and removed companies are never indexed. */
  visibility?: "public" | "hidden" | "removed";
  /** Absolute URL of the company's own site. */
  websiteUrl?: string;
  /** Absolute URLs of Facebook, Instagram and other profiles. */
  socialUrls?: readonly string[];
  address?: SeoAddress;
  /** Base location, also the centre of the delivery radius. */
  geo?: SeoGeoPoint;
  /** Pass only contacts that may be published. */
  telephone?: string;
  email?: string;
  /** Names of towns and counties the company delivers to. */
  servedPlaces?: readonly string[];
  /** Delivery radius around `geo`. */
  serviceRadiusKm?: number;
  priceStatus: PriceStatus;
  /** The public "from" price, for `public_from`. Needs a source and a checked date to be shown. */
  fromPriceCents?: Money;
  priceSourceUrl?: string;
  priceCheckedAt?: LocalDate;
  /** Products with confirmed prices, for `confirmed` and `bookable`. */
  products?: readonly SeoProduct[];
  /** Only ratings from verified reviews. */
  rating?: { value: number; verifiedCount: number };
}

/** A town, county or holiday area. */
export interface SeoPlace {
  slug: string;
  name: string;
  /** "In <place>" form, e.g. "Tartus" or "Saaremaal". It can't be derived reliably from `name`. */
  nameIn?: string;
}

export interface SeoFaq {
  question: string;
  answer: string;
}

/** What every page can say about itself. */
export interface SeoPage {
  /** Requested path or URL, with its query. Defaults to the page kind's own path. */
  url?: string;
}

export interface PageDataByKind {
  home: SeoPage;
  search: SeoPage;
  town: SeoPage & { place: SeoPlace; companyCount: number };
  county: SeoPage & { place: SeoPlace; companyCount: number };
  company: SeoPage & { company: SeoCompany };
  priceGuide: SeoPage;
  ranking: SeoPage;
  legal: SeoPage & { path: string; title: string; description: string };
}

export type PageKind = keyof PageDataByKind;
