## Why

The site has pages for places and companies but none for what people search by product ("haagissaun rent") or question ("how
to heat a tub"), and nothing that tells a company what the portal offers it (docs/02 §2.7, docs/06 §6.4).

## What Changes

- Product type pages `/puukyttega-tynn`, `/elektriline-mullivann`, `/haagissaun`.
- `/firmadele` for rental companies.
- A guide section `/juhend` with four draft guides that stay unindexed until the owner approves each.
- These pages in the sitemap, `llms.txt`, the footer and the home page.

Implements docs/02 §2.6 and §2.7, docs/06 §6.3–6.4. Roadmap phase 1b. Russian is left out until keyword research shows
demand.

## Capabilities

### New Capabilities
- `content-pages`: product type pages, the page for companies, guides and their place in the crawl files.

### Modified Capabilities

## Impact

- **Owns:** `src/app/{puukyttega-tynn,elektriline-mullivann,haagissaun,firmadele,juhend}/`, `src/content/`,
  `src/lib/content/`, `src/app/{page.tsx,sitemap.xml,llms.txt}`, `src/components/layout/`,
  `src/lib/directory/crawl.ts`, `src/lib/seo/url.ts`.
- **Shared, insert only:** `src/lib/i18n/et.ts` (`content.`), `src/lib/seo/llms.ts` (extra link sections).
- **Depends on:** nothing to build. The claim button on `/firmadele` waits for `add-company-claim-and-dashboard`.
- No database, binding or dependency changes.
