## MODIFIED Requirements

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
