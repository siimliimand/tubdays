# structured-data Specification

## Purpose
Describe companies, town pages and the portal to search engines and AI assistants as schema.org JSON-LD, without claiming prices or ratings that the pages wouldn't show. Implemented as pure functions in `src/lib/seo/`.
## Requirements
### Requirement: LocalBusiness for each company
`companyJsonLd(company, baseUrl, now)` SHALL return a schema.org `LocalBusiness` object with `@id` (canonical URL + `#business`), `name`, `url` (the portal page), `sameAs` (company website and social links), `address`/`geo` when known, `telephone` and `email` when public, and `areaServed` (place names or a `GeoCircle` for radius areas). It SHALL omit empty fields instead of outputting empty strings.

#### Scenario: Optional fields omitted
- **WHEN** a company has no email
- **THEN** the object has no `email` key

#### Scenario: Radius area
- **WHEN** the company serves a 50 km radius around its base
- **THEN** `areaServed` contains a `GeoCircle` with the base `geoMidpoint` and `geoRadius` 50000 (metres)

### Requirement: Offers follow the price display rule
Offers SHALL be included according to the company's price status:
- `none`: no offers
- `public_from`: `offers` with a `PriceSpecification` that has `minPrice` and `priceCurrency: "EUR"`, only when `priceDisplay` would show it: it has a source and a checked date and isn't stale (≤ 180 days)
- `confirmed` / `bookable`: offers per product with `minPrice`
The builders SHALL NEVER output a calculated total price for a customer request.

#### Scenario: Unclaimed with stale price
- **WHEN** priceStatus is `public_from` and the price was checked 200 days ago
- **THEN** the object contains no `offers`

#### Scenario: Price in euros
- **WHEN** the from price is 8950 cents
- **THEN** `minPrice` is `89.50` and `priceCurrency` is `"EUR"`

### Requirement: Ratings only when real
`aggregateRating` SHALL be included only when the input has at least one verified review count and a rating value; it SHALL never be invented or defaulted.

#### Scenario: No reviews
- **WHEN** the company has no reviews
- **THEN** there is no `aggregateRating`

### Requirement: Town page structured data
`townPageJsonLd(place, companies, faqs, baseUrl)` SHALL return a graph with `BreadcrumbList` (Home → place), `ItemList` of the companies' `LocalBusiness` `@id`s in the displayed order, and `FAQPage` when FAQs exist.

#### Scenario: Order kept
- **WHEN** companies are passed in ranking order A, B, C
- **THEN** the `ItemList` positions are 1 = A, 2 = B, 3 = C

### Requirement: Safe serialisation
`serializeJsonLd(obj)` SHALL produce JSON that is safe inside `<script type="application/ld+json">`: `<`, `>`, `&`, U+2028 and U+2029 escaped.

#### Scenario: Script injection attempt
- **WHEN** a company name contains `</script><script>alert(1)</script>`
- **THEN** the output contains no literal `</script>`

