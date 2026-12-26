# directory-data-model Specification

## Purpose
Tables, constraints and data-status rules of the Phase 1a directory. Implemented in `src/lib/db/` and `migrations/`.
## Requirements
### Requirement: Company record
The `company` table SHALL store: `id`, unique `slug`, `name`, optional `legalName`, optional `registryCode` (8 digits), `type` (`OU`|`FIE`|`AS`|`MTU`|`unknown`), `description` (our own neutral text), contacts (`website`, `email`, `phone`, `facebook`, `instagram`), base `lat`/`lng`, `address`, `status` (`unclaimed`|`claimed`|`hidden`|`removed`), `dataSource` (`public`|`company`), `priceStatus` (`none`|`public_from`|`confirmed`|`bookable`), `lastCheckedAt`, `createdAt`, `updatedAt`.

#### Scenario: Unique slug
- **WHEN** a second company is inserted with an existing slug
- **THEN** the database rejects it

#### Scenario: Removed companies are not public
- **WHEN** a company has status `hidden` or `removed`
- **THEN** public queries provided by the data layer don't return it

### Requirement: Facts have sources
Every publicly collected fact group (contacts, location, products, prices) SHALL have a `company_source` row with `sourceUrl`, `collectedAt` and `field`, so pages can show "source and last checked date".

#### Scenario: Price without a source
- **WHEN** a `public_price` is stored for a company with `dataSource = public`
- **THEN** the import requires a `sourceUrl` and `checkedAt` for it

### Requirement: Service areas and delivery
`service_area` SHALL support types `radius` (`radiusKm`), `county` (list of county codes) and `polygon` (GeoJSON text). `delivery_rule` SHALL store a rule type (`free`|`fixed`|`per_km`|`bands`) and JSON parameters, `maxKm`, and a `selfPickup` flag, in the shape the pricing engine expects. The rule type and parameters SHALL both be empty when the delivery fee isn't known, so that no fee is guessed.

#### Scenario: Invalid delivery parameters
- **WHEN** a `per_km` rule is saved without a rate
- **THEN** validation fails before the row is written

#### Scenario: Self pick-up with an unknown delivery fee
- **WHEN** a company offers self pick-up but publishes no delivery fee
- **THEN** a rule with `selfPickup` set and no type is stored

### Requirement: Products and public prices
`product` SHALL store `type` (`wood_tub`|`electric_tub`|`jacuzzi`|`sauna`|`combo`|`other`), `name`, `capacityPersons`, `active`. `public_price` SHALL store the "from" amount in cents per product (or company-wide), `sourceUrl`, `checkedAt` and an optional note.

#### Scenario: Amount in cents
- **WHEN** a price of "89 €" is imported
- **THEN** it's stored as 8900

### Requirement: Referral events without personal data
`referral_event` SHALL contain only `companyId`, `type` (`view`|`website_click`|`phone_reveal`|`email_click`|`inquiry`|`booking_request`), `page`, `channel` and `createdAt`. It SHALL NOT store IP addresses, user agents, cookies or any identifier of the visitor.

#### Scenario: Schema check
- **WHEN** the schema test inspects the `referral_event` columns
- **THEN** only the allowed columns exist

### Requirement: Outreach tracking
`outreach` SHALL store per company: `status` (`not_contacted`|`emailed`|`called`|`claimed`|`declined`|`removed`), `lastContactAt`, `channel`, `notes`, and whether the company objected to contact (`doNotContact`).

#### Scenario: Do not contact
- **WHEN** `doNotContact` is true
- **THEN** the data layer's "next to contact" query excludes that company

### Requirement: Places table
`place` SHALL mirror the curated dataset fields (`slug`, `name`, `type`, `countyCode`, `lat`, `lng`, optional `geojson`, optional `contentMd` for town page text).

#### Scenario: Seeding is repeatable
- **WHEN** the places seed runs twice
- **THEN** the table contains each place once (upsert by slug)

### Requirement: Indexes for search
The schema SHALL index `company(lat, lng)`, `company(status)`, `referral_event(companyId, createdAt)` and `place(type)`.

#### Scenario: Migration contains indexes
- **WHEN** the generated migration is inspected
- **THEN** these indexes are created
