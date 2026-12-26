# company-import Specification

## Purpose
Get the company research spreadsheet into D1: the CSV template, row-level validation and a repeatable import that respects company-managed and removed companies. Implemented in `src/lib/db/import/` and `scripts/import/`.
## Requirements
### Requirement: Research CSV template
The repository SHALL contain `docs/data/companies-template.csv` (header row + one fictional example row clearly marked as an example) and `docs/data/README.md` describing every column, allowed values and formats (prices in euros with comma or dot, coordinates as decimal degrees, multiple values separated by `;`).

#### Scenario: Template matches importer
- **WHEN** the template file is passed to the validator
- **THEN** it parses without column errors (the example row is skipped because it's marked as an example)

### Requirement: Validation with row-level errors
`parseCompaniesCsv(text)` SHALL return `{ records, errors }`, where each error has the row number, column and a message in plain language. Invalid rows SHALL NOT be imported; valid rows SHALL still be returned.

#### Scenario: Bad coordinate
- **WHEN** row 7 has latitude "59,4x"
- **THEN** an error `{ row: 7, column: "lat", message: ... }` is returned and the other rows are still valid

#### Scenario: Estonian number formats
- **WHEN** a price cell contains "89,50 €"
- **THEN** it parses as 8950 cents

#### Scenario: Missing source for a public price
- **WHEN** a row has a price but no price source URL
- **THEN** that row has an error for the source column

### Requirement: Slugs generated and stable
If a row has no slug, the importer SHALL generate one from the company name with the Estonian slug rules, adding `-2`, `-3`… on collision. Existing slugs SHALL never be changed by an import.

#### Scenario: Name collision
- **WHEN** two different companies are both named "Tünnirent"
- **THEN** their slugs are "tunnirent" and "tunnirent-2"

### Requirement: Idempotent import
The import script SHALL upsert by slug. Running the same file twice SHALL produce the same database state. Fields edited by a claimed company (`dataSource = company`) SHALL NOT be overwritten by a public-data import. Nothing SHALL be written for a company with status `removed`.

#### Scenario: Claimed company protected
- **WHEN** a CSV row updates the phone number of a company whose data source is `company`
- **THEN** the phone number is not changed, and the import report lists the skipped field

#### Scenario: Removed company stays removed
- **WHEN** a CSV row matches a company with status `removed`
- **THEN** the company isn't updated or created again, and the report lists it as skipped

### Requirement: Dry run and report
The import script SHALL support `--dry-run` and SHALL print a report: rows read, valid, invalid (with errors), companies created, updated, unchanged, and fields skipped.

#### Scenario: Dry run writes nothing
- **WHEN** the script runs with `--dry-run`
- **THEN** no database writes happen and the report is printed
