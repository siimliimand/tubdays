# content-pages Specification

## Purpose
The pages people find by product or question: product type pages, the page for rental companies, guides and their place in the crawl files.
## Requirements
### Requirement: Product type pages
`/puukyttega-tynn`, `/elektriline-mullivann` and `/haagissaun` SHALL list every public company offering that kind of product,
in the published ranking order, with breadcrumbs and JSON-LD.

#### Scenario: Only matching companies
- **WHEN** one company offers only an electric tub
- **THEN** it is on `/elektriline-mullivann` and not on `/haagissaun`

#### Scenario: No company
- **WHEN** nobody offers the type
- **THEN** the page says so, is `noindex` and is not in the sitemap

#### Scenario: Too few prices
- **WHEN** two companies have a current price for the type
- **THEN** no price range is shown

### Requirement: Page for companies
`/firmadele` SHALL say that listing is free, how ranking works, and how to claim, correct or remove a page, and SHALL NOT
advertise features that do not exist.

#### Scenario: Reachable
- **WHEN** any public page is opened
- **THEN** the footer links to `/firmadele`

### Requirement: Guides
`/juhend` SHALL list published guides. An unpublished guide MUST be `noindex`, marked as a draft and left out of the list,
sitemap and `llms.txt`.

#### Scenario: Approval
- **WHEN** a guide is marked published
- **THEN** it becomes indexable and appears in the list, sitemap and `llms.txt`

#### Scenario: Unknown guide
- **WHEN** `/juhend/<slug>` names no guide
- **THEN** it returns 404

### Requirement: Content pages are discoverable
Indexable content pages SHALL have their own title, description and canonical URL, and SHALL be in the sitemap and
`llms.txt`.

#### Scenario: Metadata
- **WHEN** the sitemap is read
- **THEN** every content URL in it answers 200 and is not `noindex`

