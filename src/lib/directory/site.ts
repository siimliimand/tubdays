/** Portal constants and the mapping to the SEO builders' shapes. */
import type { Metadata } from "next";
import { estonianDate } from "./today";
import { t } from "@/lib/i18n";
import { DEFAULT_AI_CRAWLERS, type PageMeta, type SeoCompany, type SeoConfig } from "@/lib/seo";
import { priceFor } from "./price";
import type { DirectoryCompany } from "./types";

/** Canonicals point to production from every environment; only production is indexed. */
export const SITE: SeoConfig = {
  baseUrl: "https://tubdays.com",
  siteName: t("site.name"),
  aiCrawlers: DEFAULT_AI_CRAWLERS,
};

/** Where companies claim, correct or remove their page, and where privacy requests go. */
export const CONTACT_EMAIL = "info@tubdays.com";

export function toMetadata({ title, description, canonical, robots }: PageMeta): Metadata {
  return { title, description, robots, alternates: { canonical } };
}

/** Phone and email are left out on purpose: they must not appear in structured data. */
export function toSeoCompany(company: DirectoryCompany, now = estonianDate()): SeoCompany {
  const price = priceFor(company, now);
  const radius = company.serviceAreas.find((area) => area.type === "radius");
  return {
    slug: company.slug,
    name: company.name,
    websiteUrl: company.websiteUrl,
    socialUrls: company.socialUrls,
    address: { streetAddress: company.address },
    geo: { lat: company.base.lat, lon: company.base.lng },
    serviceRadiusKm: radius?.radiusKm,
    // The offer is the "from" price, whether it was published or confirmed.
    priceStatus: company.priceStatus === "confirmed" ? "public_from" : company.priceStatus,
    ...(price.kind === "from" && {
      fromPriceCents: price.amount,
      priceSourceUrl: price.source,
      priceCheckedAt: price.checkedAt,
    }),
  };
}
