import { describe, expect, it } from "vitest";
import { localDate } from "@/lib/pricing";
import { companyJsonLd, townPageJsonLd, websiteJsonLd } from "./jsonld";
import type { SeoCompany } from "./types";

const base = "https://example.ee";
const now = localDate("2027-07-01");
const minimal: SeoCompany = { slug: "naidis-tunnid", name: "Näidis Tünnid OÜ", priceStatus: "none" };
const publicPrice = {
  priceStatus: "public_from",
  fromPriceCents: 8_950,
  priceSourceUrl: "https://naidis.ee/hinnad",
  priceCheckedAt: localDate("2027-06-01"),
} as const;

const build = (extra: Partial<SeoCompany>) => companyJsonLd({ ...minimal, ...extra }, base, now);

describe("companyJsonLd", () => {
  it("has only the known fields", () => {
    expect(build({ email: "", telephone: "  ", socialUrls: [], servedPlaces: [], address: {} })).toStrictEqual({
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      "@id": "https://example.ee/rendifirma/naidis-tunnid#business",
      name: "Näidis Tünnid OÜ",
      url: "https://example.ee/rendifirma/naidis-tunnid",
    });
  });

  it("includes contacts, links, address and location", () => {
    const ld = build({
      websiteUrl: "https://naidis.ee",
      socialUrls: ["https://facebook.com/naidis", "", "https://naidis.ee"],
      address: { locality: "Tartu", region: "Tartu maakond", streetAddress: "" },
      geo: { lat: 58.38, lon: 26.72 },
      telephone: "+372 5555 5555",
      email: "info@naidis.ee",
    });
    expect(ld).toMatchObject({
      sameAs: ["https://naidis.ee", "https://facebook.com/naidis"],
      geo: { "@type": "GeoCoordinates", latitude: 58.38, longitude: 26.72 },
      telephone: "+372 5555 5555",
      email: "info@naidis.ee",
    });
    expect(ld.address).toStrictEqual({
      "@type": "PostalAddress",
      addressLocality: "Tartu",
      addressRegion: "Tartu maakond",
      addressCountry: "EE",
    });
  });

  it("lists served places and the delivery circle", () => {
    const ld = build({ geo: { lat: 58.38, lon: 26.72 }, servedPlaces: ["Elva"], serviceRadiusKm: 50 });
    expect(ld.areaServed).toEqual([
      { "@type": "Place", name: "Elva" },
      {
        "@type": "GeoCircle",
        geoMidpoint: { "@type": "GeoCoordinates", latitude: 58.38, longitude: 26.72 },
        geoRadius: 50_000,
      },
    ]);
  });

  it("has no circle without a base location", () => {
    expect(build({ serviceRadiusKm: 50 })).not.toHaveProperty("areaServed");
  });
});

describe("offers", () => {
  it("shows none for status none, even when prices exist", () => {
    const ld = build({ ...publicPrice, priceStatus: "none", products: [{ name: "Tünn", fromPriceCents: 9_000 }] });
    expect(ld).not.toHaveProperty("offers");
  });

  it("shows a public price as a minimum in euros", () => {
    expect(build(publicPrice).offers).toEqual([
      {
        "@type": "Offer",
        priceSpecification: {
          "@type": "PriceSpecification",
          minPrice: "89.50",
          priceCurrency: "EUR",
          valueAddedTaxIncluded: true,
        },
      },
    ]);
  });

  it.each([
    ["2027-01-02", true], // 180 days
    ["2027-01-01", false], // 181 days
    ["2026-12-13", false], // 200 days
  ])("public price checked %s shown: %s", (checkedAt, shown) => {
    expect("offers" in build({ ...publicPrice, priceCheckedAt: localDate(checkedAt) })).toBe(shown);
  });

  it.each(["priceSourceUrl", "priceCheckedAt", "fromPriceCents"] as const)(
    "shows no public price without %s",
    (field) => {
      expect(build({ ...publicPrice, [field]: undefined })).not.toHaveProperty("offers");
    },
  );

  it("never uses product prices for an unclaimed company", () => {
    const ld = build({ priceStatus: "public_from", products: [{ name: "Tünn", fromPriceCents: 9_000 }] });
    expect(ld).not.toHaveProperty("offers");
  });

  it.each(["confirmed", "bookable"] as const)("shows an offer per priced product when %s", (priceStatus) => {
    const ld = build({
      priceStatus,
      products: [
        { name: "Puuküttega tünn", fromPriceCents: 9_000 },
        { name: "Hinnata" },
        { name: "Saun", fromPriceCents: 12_005 },
      ],
    });
    expect(ld.offers?.map((o) => [o.itemOffered?.name, o.priceSpecification.minPrice])).toEqual([
      ["Puuküttega tünn", "90.00"],
      ["Saun", "120.05"],
    ]);
  });
});

describe("aggregateRating", () => {
  it("is added for verified reviews", () => {
    expect(build({ rating: { value: 4.6, verifiedCount: 12 } }).aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.6,
      reviewCount: 12,
      bestRating: 5,
      worstRating: 1,
    });
  });

  it.each([undefined, { value: 5, verifiedCount: 0 }, { value: 0, verifiedCount: 3 }, { value: NaN, verifiedCount: 3 }])(
    "is left out for %o",
    (rating) => {
      expect(build({ rating })).not.toHaveProperty("aggregateRating");
    },
  );
});

describe("townPageJsonLd", () => {
  const tartu = { slug: "tartu", name: "Tartu" };

  it("has breadcrumbs, companies in order and FAQs", () => {
    const ld = townPageJsonLd(
      tartu,
      [{ slug: "c" }, { slug: "a" }],
      [{ question: "Kui palju maksab?", answer: "Hind sõltub firmast." }],
      base,
    );
    expect(ld).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Avaleht", item: "https://example.ee/" },
            { "@type": "ListItem", position: 2, name: "Tartu", item: "https://example.ee/tynni-rent/tartu" },
          ],
        },
        {
          "@type": "ItemList",
          itemListElement: ["c", "a"].map((slug, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `https://example.ee/rendifirma/${slug}`,
            item: { "@id": `https://example.ee/rendifirma/${slug}#business` },
          })),
        },
        {
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: "Kui palju maksab?",
              acceptedAnswer: { "@type": "Answer", text: "Hind sõltub firmast." },
            },
          ],
        },
      ],
    });
  });

  it("leaves out the list and FAQ when empty", () => {
    const ld = townPageJsonLd(tartu, [], [{ question: "?", answer: "" }], base);
    expect(ld["@graph"].map((node) => node["@type"])).toEqual(["BreadcrumbList"]);
  });
});

describe("websiteJsonLd", () => {
  it("names the portal", () => {
    expect(websiteJsonLd({ baseUrl: base, siteName: "Portaal" })).toMatchObject({
      "@type": "WebSite",
      name: "Portaal",
      url: "https://example.ee/",
    });
  });
});
