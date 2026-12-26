# crawl-and-index Specification

## Purpose
Control how pages are titled, crawled and indexed: page metadata, canonical and noindex rules, sitemap, robots.txt and llms.txt. Implemented as pure functions in `src/lib/seo/`.
## Requirements
### Requirement: Page metadata patterns
`pageMeta(kind, data, config)` SHALL return title, description, canonical URL and robots directive for the page kinds `home`, `search`, `town`, `county`, `company`, `priceGuide`, `ranking`, `legal`. Titles SHALL be at most 60 characters and descriptions at most 160 characters, truncated at a word boundary with "…".

#### Scenario: Town page title
- **WHEN** kind is `town` and the place is Tartu with 7 companies
- **THEN** the title is in Estonian, contains "Tartu" and is ≤ 60 characters

#### Scenario: Long company name
- **WHEN** the generated title would be 75 characters
- **THEN** it's truncated at a word boundary to ≤ 60 characters, ending in "…"

### Requirement: Canonical and noindex rules
Canonical URLs SHALL be absolute, lowercase paths without query strings or trailing slashes (except the home page). Search result pages (`/otsi`) and any URL with filter query parameters (any parameter other than tracking ones such as `utm_*`) SHALL be marked `noindex, follow`. Hidden or removed companies SHALL NOT have indexable pages.

#### Scenario: Search page
- **WHEN** metadata is built for `/otsi?asukoht=tartu`
- **THEN** robots is `noindex, follow`

#### Scenario: Canonical strips query
- **WHEN** the page URL is `/tynni-rent/tartu?utm_source=x`
- **THEN** the canonical is `https://<domain>/tynni-rent/tartu`

### Requirement: Sitemap
`buildSitemaps(entries, baseUrl)` SHALL produce valid sitemap XML with `loc` and `lastmod`, XML-escaped. It SHALL split into multiple files of at most 50,000 URLs with a sitemap index when needed, and SHALL exclude `noindex` pages.

#### Scenario: Escaping
- **WHEN** an entry URL contains `&`
- **THEN** it's written as `&amp;`

#### Scenario: Index needed
- **WHEN** there are 50,001 entries
- **THEN** two sitemap files and a sitemap index are produced

### Requirement: robots.txt
`buildRobotsTxt(config)` SHALL allow all crawlers on public pages, disallow `/admin`, `/api/`, `/go/`, `/embed/`, `/otsi`, include the sitemap URL, and SHALL explicitly allow the AI crawler user agents listed in configuration.

#### Scenario: Tracked redirects not crawled
- **WHEN** robots.txt is generated
- **THEN** it contains `Disallow: /go/`

#### Scenario: AI crawler allowed
- **WHEN** configuration lists `OAI-SearchBot` and `Claude-SearchBot`
- **THEN** robots.txt has an explicit `Allow: /` group for each

### Requirement: llms.txt
`buildLlmsTxt(input)` SHALL produce Markdown following the llms.txt convention: an H1 with the portal name, a short summary block, and sections linking to the main pages (towns, price guide, ranking explanation, API documentation when available), with one-line descriptions. Content SHALL use only the given data.

#### Scenario: Towns listed
- **WHEN** 20 town pages are given
- **THEN** the output has a section listing all 20 with absolute links

