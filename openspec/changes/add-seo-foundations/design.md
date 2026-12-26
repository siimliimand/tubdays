## Context

Pages will use the Next.js metadata API (via vinext) and render JSON-LD in script tags. The rules on what may be claimed about prices
and ratings come from the product principles (docs/01 §6, docs/05 §5.3). Search engines and AI assistants read the same data.

## Goals / Non-Goals

**Goals:** pure builders with strict tests; one place for SEO rules; outputs that are safe to embed.

**Non-Goals:** route handlers and page wiring (done with pages), page content and copywriting, translations other than Estonian (hreflang is ready but unused), Search Console setup.

## Decisions

1. **Plain input interfaces** (`SeoCompany`, `SeoPlace`, `SeoPage`) defined locally, including `priceStatus`, `fromPriceCents`, `priceCheckedAt`. Later code maps DB rows to them. This avoids waiting for the data model.
2. **Staleness rule:** import `PRICE_STALE_DAYS` from add-pricing-engine if it's already merged; otherwise define `PRICE_STALE_DAYS = 180` locally and reconcile after merging (task 5.2), so there's only one source of truth in the end.
3. **Typed schema.org objects** with hand-written minimal types. *Alternative:* the `schema-dts` package, which is fine to adopt if it stays a dev-only type dependency.
4. **Title/description templates** in Estonian live in this module as functions (not the i18n dictionary yet). They can move to i18n when RU/EN are added.
5. **No date reading inside builders:** `now` and `lastmod` are passed in.
6. **AI crawler list in configuration** (not hard-coded in the builder), because the names change. The list must match the Cloudflare AI Crawl Control settings.
7. Same shared minimal `vitest.config.ts` rule as add-pricing-engine. Validate the JSON-LD output in tests against expected snapshots; check samples manually with Google's Rich Results Test before launch.

## Risks / Trade-offs

- [Google ignores or penalises self-serving reviews markup] → Use `aggregateRating` only for verified reviews and follow Google's current review-snippet guidelines (check before enabling).
- [Thin town pages] → Builders don't create content; the content rule (docs/02 §2.6) is enforced editorially.

## Open Questions

- Final domain (builders take `baseUrl`, so they aren't affected).
