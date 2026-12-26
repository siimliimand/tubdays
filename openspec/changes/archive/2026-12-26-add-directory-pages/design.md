## Context

Libraries are in place (`@/lib/{pricing,geo,seo,db}`, `@/components/map`). The app uses `cacheComponents` with a KV data
adapter on vinext. The schema holds only public "from" prices, so in 1a every company is `none` or `public_from`.

## Goals / Non-Goals

**Goals:** fast, indexable, neutral public pages; one data layer and one card for every page that lists companies.

**Non-Goals:** search (add-location-search), click tracking (add-referral-tracking), editing data (add-admin-import-ui),
claim flow, product type pages, Russian or English.

## Contract

Other changes build against these signatures. Change them only together with the consumers' tasks.

```ts
// src/lib/directory/types.ts
export const DIRECTORY_CACHE_TAG = "directory";

export interface DirectoryPrice { productType?: ProductType; amount: number; source: string; checkedAt: LocalDate }

export interface DirectoryCompany {
  slug: string;
  name: string;
  description?: string;
  address?: string;
  base: { lat: number; lng: number };
  serviceAreas: ServiceArea[];          // from @/lib/geo
  selfPickup: boolean;
  products: { type: ProductType; name: string; capacityPersons?: number }[];
  priceStatus: PriceStatus;             // from @/lib/pricing
  prices: DirectoryPrice[];             // cents
  verified: boolean;                    // claimed, or data supplied by the company
  lastCheckedAt?: string;
  websiteUrl?: string;
  socialUrls: string[];
  contacts: { website: boolean; phone: boolean; email: boolean; facebook: boolean; instagram: boolean };
}

export interface RankedCompany { company: DirectoryCompany; covered?: boolean; distanceKm?: number }

// src/lib/directory/index.ts
getDirectoryCompanies(): Promise<DirectoryCompany[]>              // public companies only, cached
getDirectoryCompany(slug: string): Promise<DirectoryCompany | null>
priceFor(company: DirectoryCompany, now: LocalDate, type?: ProductType): PriceDisplay
rankCompanies(companies: DirectoryCompany[], point?: CustomerPoint): RankedCompany[]

// src/components/company/CompanyCard.tsx
<CompanyCard company price distanceKm? covered? />
```

The stubs return `[]`, `null`, `{ kind: "ask", reason: "NO_PRICE" }`, the input order, and nothing.
Phone numbers and email addresses are deliberately not in `DirectoryCompany`: they must not reach cached HTML.

## Decisions

1. **One cached read** of all public companies (a few hundred at most), tagged `directory`, `cacheLife` of one hour. Pages filter in memory. Admin edits call `revalidateTag("directory", { expire: 0 })`; the CLI importer can't, so the hour is its upper bound.
2. **No database at build time:** pages must not prerender with an empty database. Verify in a built Worker, not only in `vite dev`.
3. **Best match** = delivers to the point, then distance, then verified, then completeness (description, contact, website, price, service area, products), then slug. Without a point: verified, completeness, slug. No code path may treat a company specially. `/kuidas-jarjestame` describes exactly this.
4. **A place page lists** every company whose coverage includes the place's point (`coverage()` with the place's county code); county pages also include companies based in the county.
5. **Thin pages:** a place page with no companies is `noindex` and left out of the sitemap. Others show computed local facts (count, lowest price, nearest company) plus `place.content_md` if present.
6. **JSON-LD omits phone and email**, so referrals are counted and addresses are not harvested. Website and social URLs stay.
7. **Legal and ranking texts** ship as Estonian drafts and need the owner's and a lawyer's review before production. The privacy text covers referral events (no personal data), address search through In-ADS, its 7-day cache, and Cloudflare.
8. **Site origin** for canonicals is one constant, `https://tubdays.com`, also on staging (which is already `noindex`).

## Proof: `"use cache"` on vinext (task 2.1, 2026-12-26)

Checked with `vite build` and `wrangler dev` on a local D1:

- A `"use cache"` read of D1 with `cacheTag` works; `revalidateTag("directory", { expire: 0 })` makes the next request read again. The KV fallback isn't needed.
- The build prerenders nothing from the database: the reads in `src/lib/directory/index.ts` call `connection()` before the cached function, so every consumer is safe.
- `notFound()` and `permanentRedirect()` inside `<Suspense>` answer **200**, because the shell is already sent. Pages that need the right status (company, place) therefore have `export const instant = false` and no Suspense boundary above the check.
- vinext streams metadata of request-time pages into `<body>`. `htmlLimitedBots: /.*/` in `next.config.ts` keeps title, canonical and robots in `<head>` for every user agent.
- The cache life is `revalidate` 30 min and `expire` 1 h, so nothing older than an hour is served after a CLI import.

## Risks / Trade-offs

- [`"use cache"` with D1 bindings on vinext is young] → Prove it first (task 2.1); fall back to request-time reads with KV.
- [Little data means thin pages] → The `noindex` rule; check the research spreadsheet before launch.
- [Distance ranks above verification, so verification rarely matters] → Follows docs/02 §2.4; revisit with real data.

## Open Questions

- Should phone numbers appear in structured data after all, for Google and AI assistants? This trades tracking for reach.
