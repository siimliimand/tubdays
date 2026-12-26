# directory-pages Specification

## Purpose
The public Estonian pages of the directory: home, place, company and price guide pages and the links every page carries.
## Requirements
### Requirement: Place pages
`/tynni-rent/<slug>` SHALL list in best-match order every public company that serves the place, as cards and on a map, with breadcrumbs and JSON-LD.

#### Scenario: Company based elsewhere
- **WHEN** a Tallinn company's radius covers Keila
- **THEN** it is listed on the Keila page

#### Scenario: Empty place
- **WHEN** no company serves the place
- **THEN** the page says so and is `noindex`

#### Scenario: Old or unknown slug
- **WHEN** the slug is in `SLUG_REDIRECTS`
- **THEN** it redirects permanently; any other unknown slug returns 404

### Requirement: Company page
`/rendifirma/<slug>` SHALL show the name, description, base location, service area on a map, products, price per the display rule, a data badge ("Andmed kinnitatud" or "Avalikest allikatest") with the last checked date, contact actions, and how to claim or correct the page: a link to `/noua/<slug>` for an unclaimed company and to `/sisene` for a claimed one.

#### Scenario: Unclaimed company with a public price
- **WHEN** the company has a current public price
- **THEN** the page shows "alates X €" with source and date and no calculated total

#### Scenario: No phone number in the HTML
- **WHEN** the company has a phone number
- **THEN** the number does not appear anywhere in the page source

#### Scenario: Claim link
- **WHEN** the company is unclaimed
- **THEN** the page links to `/noua/<slug>`

### Requirement: Price guide
`/tynni-rendi-hinnad` SHALL summarise current public "from" prices by product type, and SHALL show figures for a type only when at least three companies have one.

#### Scenario: Too little data
- **WHEN** two companies publish a sauna price
- **THEN** no sauna figures are shown

### Requirement: Site pages
The home page SHALL offer the search box and links to places; every page SHALL link to the ranking, terms and privacy pages; all text SHALL be Estonian.

#### Scenario: Footer
- **WHEN** any public page is opened
- **THEN** the footer links to `/kuidas-jarjestame`, `/tingimused` and `/privaatsus`

