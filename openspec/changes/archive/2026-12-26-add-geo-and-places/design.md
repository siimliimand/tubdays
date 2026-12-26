## Context

Company counts are small (tens to a few hundred), so we don't need PostGIS: prefilter by bounding box in D1 and calculate the
rest in the Worker ([docs/04 §4.5](../../../../docs/04-technical-architecture.md#45-data-model-and-preventing-double-booking)). Address search uses In-ADS,
the official Estonian address service.

## Goals / Non-Goals

**Goals:** accurate distance and coverage; a reliable, reviewed places dataset; a robust In-ADS client.

**Non-Goals:** road distance/routing (straight-line in Phase 1; revisit later), maps (add-estonia-map), the HTTP route
and KV wiring (built together with search pages), countries other than Estonia (keep an interface for a future provider).

## Decisions

1. **Haversine, straight-line distance.** Simple and good enough for "nearest" and radius rules; companies define delivery in km anyway. Road distance is an open question for later.
2. **County codes = ISO 3166-2:EE** (e.g. EE-37 Harju, EE-74 Saare, EE-79 Tartu). **Verify the full code list** against the official ISO list when building the dataset.
3. **Places dataset in code** (`src/data/places-ee.ts`), not only in the DB. It's small, reviewed in pull requests, and seeded into D1 later. Coordinates come from an official or open source (Maa-amet place names or OpenStreetMap); record the source and date. **Coordinates must not be typed from memory.**
4. **Slug rule:** lowercase; õ→o, ä→a, ö→o, ü→u, š→s, ž→z; spaces and punctuation → `-`; collapse repeats. The fixed URL prefix `tynni-rent` in docs is chosen separately and isn't produced by this function.
5. **In-ADS client:** `fetch` with `AbortSignal.timeout`; parse defensively with Zod; the provider sits behind a `Geocoder` interface so other countries can plug in their own. **Verify the current In-ADS endpoint, parameters, response fields and usage terms** before coding. If only L-EST97 is returned, implement the Lambert Conformal Conic inverse with the official L-EST97 parameters (no dependency).
6. **Point-in-polygon** via ray casting on GeoJSON rings, with holes handled. No dependency.
7. Same shared minimal `vitest.config.ts` rule as add-pricing-engine. Network tests use recorded fixtures and never call In-ADS in CI.

## Findings (checked 2026-12-26)

**In-ADS** ([developer guide](https://inaadress.maaamet.ee/inaadress/js/pdf/en/in_aadress_developer_manual.pdf) v3.1.2 §7,
[terms of use](https://geoportaal.maaruum.ee/docs/aadress/In-ADS_terms_of_use.pdf) v1.3 of 2024-01-03):

- `GET https://inaadress.maaamet.ee/inaadress/gazetteer?address=…&results=…` returns plain JSON when `callback` is omitted.
  `results` is at most 100. With no match, `addresses` is absent.
- Responses carry WGS84 (`viitepunkt_b` latitude, `viitepunkt_l` longitude) next to L-EST97, so **no conversion is implemented**.
- `ehakmk` is the county's EHAK code and equals the digits of the ISO 3166-2 code.
- Free of charge; the data is open data. Limit per IP: 3000 queries / 10 min and 10 000 / hour, or 2000 and 6000 from outside Estonia.
- A query runs from the 4th character or when the user starts it, after a 500 ms pause in typing, via the consuming system's IP.
  The client therefore needs 4 characters, or 3 with `manual: true`; the debounce belongs to the search UI.
- No attribution requirement is stated. The guide shows `http://` URLs; the service answers on HTTPS.

**County codes:** checked against Wikipedia's ISO 3166-2:EE table (not the ISO catalogue itself) and In-ADS `ehakmk`.
ISO changed 11 codes on 2020-11-24; for example Tartu went from EE-78 to **EE-79**.

**Places:** `scripts/places/build.mjs` takes points from In-ADS (Lahemaa from OpenStreetMap). "Pärnu rannik" has no official
point, so Häädemeeste stands for it (editorial choice, open to change).

**To handle with the API route:** Cloudflare's outgoing IPs are shared with other Workers users and may count as outside
Estonia, so In-ADS could restrict us because of traffic that isn't ours. Cache results, rate-limit the route, and watch for `HTTP` failures.

## Risks / Trade-offs

- [In-ADS changes or limits usage] → `Geocoder` interface + cache. Town selection and geolocation still work without it.
- [Straight-line distance underestimates on the coast/islands] → Saaremaa/Hiiumaa delivery is usually priced separately. Companies can use county areas and distance bands; road distance stays an open question.
- [Wrong coordinates in the dataset] → Validation tests (bounding box, county consistency) plus a source for every entry.

## Open Questions

- Road distance via a routing service later? (No Cloudflare-native routing service exists, so it would be an external dependency.)
- Which holiday areas get their own pages (Otepää, Lahemaa, Pärnu coast…)? Decide after keyword research.
