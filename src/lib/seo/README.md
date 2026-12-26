# SEO builders

The one place for structured data, page metadata and crawl files (docs/02 §2.6, docs/07).
Pure functions: no framework, database or system clock. Import from `@/lib/seo`.

Routes (`/sitemap.xml`, `/robots.txt`, `/llms.txt`) and page wiring are added with the pages.

## Use

```tsx
import { localDate } from "@/lib/pricing";
import { companyJsonLd, DEFAULT_AI_CRAWLERS, pageMeta, serializeJsonLd, type SeoConfig } from "@/lib/seo";

const config: SeoConfig = { baseUrl: "https://tubdays.com", siteName: "…", aiCrawlers: DEFAULT_AI_CRAWLERS };

// In generateMetadata:
const { title, description, canonical, robots } = pageMeta("company", { company }, config);
return { title, description, robots, alternates: { canonical } };

// In the page. Never use JSON.stringify here: company data could close the script tag.
const ld = companyJsonLd(company, config.baseUrl, localDate(today));
<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(ld) }} />;
```

Pass the requested path as `data.url` whenever it can have a query, so filtered pages become `noindex`.

## Rules

- **Offers** follow the price display rule. `none`: no offers. `public_from`: one minimum price, only
  when `priceDisplay` would show it (source and checked date, at most 180 days old). `confirmed` and
  `bookable`: one minimum price per product. Never a calculated total.
- **Ratings** only from verified reviews.
- **Contacts**: pass only phone numbers and emails that may be published.
- **Noindex**: `/otsi`, any query parameter other than tracking ones (`utm_*`, `gclid`, `fbclid`,
  `msclkid`), and hidden or removed companies. In the sitemap, mark hidden companies `noindex` yourself
  or leave them out.
- **robots.txt**: `DEFAULT_AI_CRAWLERS` must agree with Cloudflare AI Crawl Control.

## Before launch

- [ ] Test a company page and a town page of each price status in the
      [Rich Results Test](https://search.google.com/test/rich-results) and the
      [Schema Markup Validator](https://validator.schema.org/). Expect Google to want an `address` on
      `LocalBusiness`.
- [ ] Before showing `aggregateRating`, check Google's current review snippet guidelines.
- [ ] Check the AI crawler user agent names, and compare them with the Cloudflare settings.
- [ ] Check that `/robots.txt` served by production is ours (Cloudflare must not manage it).
- [ ] Submit the sitemap in Google Search Console and Bing Webmaster Tools.
