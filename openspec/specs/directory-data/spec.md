# directory-data Specification

## Purpose
Public company reads for every page that lists companies: what they return, how prices are chosen and how the cache is refreshed. Implemented in `src/lib/directory/`.
## Requirements
### Requirement: Public companies only
Directory reads SHALL never return a company with status `hidden` or `removed`, and SHALL NOT include phone numbers or email addresses.

#### Scenario: Removed company
- **WHEN** a company's status is `removed`
- **THEN** it is in no list, and `getDirectoryCompany` returns null

### Requirement: Price for display
`priceFor` SHALL go through `priceDisplay`, choosing the lowest non-stale public price, limited to the given product type when there is one.

#### Scenario: Stale price skipped
- **WHEN** the cheapest price was checked 200 days ago and another 10 days ago
- **THEN** the newer price is shown with its source and checked date

### Requirement: Cache invalidation
Reads SHALL be tagged `directory` and SHALL be refreshed within one hour of any change to the database.

#### Scenario: Tag revalidated
- **WHEN** the `directory` tag is revalidated after a company is hidden
- **THEN** its page returns 404 and it is gone from every list

