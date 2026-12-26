## Context

`@/lib/geo` already has `InAdsGeocoder`, `withCache`, `coverage` and `PLACES`; its README lists the In-ADS terms (500 ms
pause, from the 4th character, server-side requests, per-IP limits). Ranking and company data come from add-directory-pages.

## Goals / Non-Goals

**Goals:** location in a few keystrokes; honest results; no more location data kept than needed.

**Non-Goals:** date and availability search, road distances, a public search API.

## Contract

```tsx
// src/components/search/SearchBox.tsx — the stub renders nothing
<SearchBox initialPlace?: string />
```

It navigates to `/otsi` with the parameters below.

## Decisions

1. **URL is the state:** `/otsi?asukoht=<label>&lat=&lng=&mk=&tyyp=&tarne=1&ise=1&sort=`. The label is the settlement, not the street, and coordinates are rounded to 3 decimals (about 100 m), so shared links and logs don't hold a home address.
2. **Server-rendered results** from the URL; the box and filters are the only client code besides the map. Without a location all companies are listed in best-match order.
3. **Filtering and sorting** are pure functions in `src/lib/search/`: product type, delivers to me (`covered`), self pick-up; sort by best match, price (unknown last) or distance. Best match is `rankCompanies`, never reimplemented here.
4. **`GET /api/address?q=&manual=`** wraps `InAdsGeocoder` with `withCache` on the `CACHE` namespace. A Workers Rate Limiting binding allows 30 requests a minute per client; the IP is only the limiter key and is not stored. Check the current binding syntax in Cloudflare's docs.
5. **Geolocation** only on a button press. The county comes from `countyOf` when the source gives none.
6. **Mobile** shows the list with a map toggle; the map loads only when shown.

## Risks / Trade-offs

- [In-ADS down or slow] → Town picker still works; show a message, never an error page.
- [Cached queries hold typed addresses] → 7-day TTL, stated in the privacy text.
- [Straight-line distance understates coast and island drives] → Label it as straight-line distance.
