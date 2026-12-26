## Why

Phase 1a needs public company, town and county pages that can be indexed before summer
([docs/02 §2.3](../../../docs/02-phase1-directory-seo.md#23-phase-1a-smallest-useful-launch-feb--mar-2027), §2.6).
The data model, pricing, geo, map and SEO libraries exist; nothing renders them yet.

## What Changes

- Public data layer `src/lib/directory/`: cached, tagged reads of public companies, price display and neutral "best match" ranking
- Pages: home, `/tynni-rent/<place>` (towns, counties, areas), `/rendifirma/<slug>`, `/tynni-rendi-hinnad`, `/kuidas-jarjestame`, `/tingimused`, `/privaatsus`
- `/sitemap.xml`, `/robots.txt`, `/llms.txt`, page metadata and JSON-LD
- Shared company card, header and footer

## Capabilities

### New Capabilities
- `directory-data`: public company reads, caching and invalidation
- `directory-pages`: the public pages
- `ranking`: the published default ordering
- `crawl-files`: the sitemap, robots and llms routes

### Modified Capabilities
<!-- none -->

## Impact

- **Phase:** 1a
- **Owns:** `src/lib/directory/**`, `src/components/company/**`, `src/components/layout/**`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/{tynni-rent,rendifirma,tynni-rendi-hinnad,kuidas-jarjestame,tingimused,privaatsus,sitemap.xml,robots.txt,llms.txt}/**`, `next.config.ts`, `test/workers/directory*.test.ts`
- **Shared touch points:** `src/lib/i18n/et.ts` (keys prefixed `directory.` only; insert, never rewrite the file)
- **Parallel with:** add-location-search, add-referral-tracking, add-admin-import-ui
- **Publishes (task group 1):** the directory contract in [design.md](design.md#contract), used by add-location-search and add-admin-import-ui
- **Consumes:** `ContactActions`, `TrackView` (stubs from add-referral-tracking) and `SearchBox` (stub from add-location-search)
