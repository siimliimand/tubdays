## Why

SEO is the main customer channel ([docs/02 §2.6](../../../docs/02-phase1-directory-seo.md#26-seo)), and the same structured data feeds
AI assistants ([docs/07](../../../docs/07-ai-assistants.md)). Structured data must follow the price display rule: no totals for unclaimed companies.
It must be correct and identical on every page, so it belongs in one tested library. It only needs plain input objects, so it can be built in parallel. Roadmap: Phase 1a.

## What Changes

- New module `src/lib/seo/` with pure builders:
  - schema.org JSON-LD: `LocalBusiness` for companies (with `areaServed`, contacts, offers depending on price status), `BreadcrumbList`, `FAQPage`, `ItemList` for town pages, `WebSite`
  - page metadata: title/description patterns in Estonian, canonical URL, `noindex` rules (search result pages), `hreflang` helper for later languages
  - `sitemap.xml` generation (split into multiple files when needed) with `lastmod`
  - `robots.txt` content that allows search engines and the chosen AI crawlers and points to the sitemap
  - `llms.txt` generation from structured inputs
- Safe JSON-LD serialisation (escaping `<` so script tags can't be broken)

## Capabilities

### New Capabilities
- `structured-data`: JSON-LD builders and their rules, including price display constraints
- `crawl-and-index`: metadata, canonical/noindex rules, sitemap, robots.txt and llms.txt

### Modified Capabilities
<!-- none -->

## Impact

- **Owns:** `src/lib/seo/**`
- **Shared touch points:** `package.json` devDependency `vitest`; root `vitest.config.ts` if missing (same minimal content as add-pricing-engine)
- **Dependencies:** none. Input types are defined locally as plain interfaces (company summary, place summary, page info). Routes (`/sitemap.xml`, `/robots.txt`, `/llms.txt`) and page wiring are added when pages are built
- **Related:** the Cloudflare AI crawler settings (setup-cloudflare-platform, task 6.2) must agree with `robots.txt`
