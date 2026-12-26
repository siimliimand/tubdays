## Context

`getDirectoryCompanies`, `rankCompanies`, `priceFor` and `CompanyCard` already provide everything a product page lists, and
the SEO library builds metadata, JSON-LD, the sitemap and `llms.txt`.

## Goals / Non-Goals

**Goals:** useful pages that are true; nothing thin in the index.

**Non-Goals:** a CMS, editing text in the admin, town page texts, other languages, promises about features not built.

## Decisions

1. **Types per page:** `puukyttega-tynn` = `wood_tub`; `elektriline-mullivann` = `electric_tub`, `jacuzzi`; `haagissaun` =
   `sauna`, `combo`.
2. **A product page** has a short original introduction, companies in the published ranking order, the range of current
   "from" prices for those types (only with at least three companies, like the price guide) and a short FAQ.
3. **Guides are files** in `src/content/guides/`, each with title, description and `published`. An unpublished guide is
   reachable for review but `noindex`, marked as a draft and left out of the sitemap, `llms.txt` and the index page.
4. **No invented facts.** Where a guide needs a number (heating time, capacity) and there is no source, leave a marked gap
   for the owner.
5. **`/firmadele`** states what exists: a free listing, neutral published ranking, correction and removal. It links to
   `/sisene` once claiming is live and to the contact address until then.

## Risks / Trade-offs

- [Pages are thin while there is little company data] → Empty product pages are `noindex`.
- [Drafted Estonian text reads badly or is wrong] → The owner reviews before `published` is set.
