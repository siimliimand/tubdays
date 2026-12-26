# crawl-files Specification

## Purpose
The `/sitemap.xml`, `/robots.txt` and `/llms.txt` routes served from the SEO builders with current public data.
## Requirements
### Requirement: Crawl files are served
`/sitemap.xml`, `/robots.txt` and `/llms.txt` SHALL be served from the existing SEO builders with the current public data.

#### Scenario: Sitemap content
- **WHEN** one company is hidden and one town has no companies
- **THEN** neither URL is in the sitemap

#### Scenario: Robots
- **WHEN** `/robots.txt` is requested
- **THEN** it disallows `/go/`, `/admin`, `/api/` and `/otsi` and names the sitemap

