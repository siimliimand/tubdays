# admin-import Specification

## Purpose
Importing company data from a CSV file under `/admin`, with a preview before writing.
## Requirements
### Requirement: Preview before writing
CSV import SHALL first show what would be created, updated, skipped and rejected, and SHALL write only after confirmation.

#### Scenario: Preview
- **WHEN** a file is uploaded
- **THEN** the report is shown and the database is unchanged

#### Scenario: Rows with errors
- **WHEN** the file has valid and invalid rows and the admin confirms
- **THEN** valid rows are imported and each invalid row is listed with its row number and column

#### Scenario: Same file twice
- **WHEN** an applied file is uploaded again
- **THEN** the preview shows no changes

### Requirement: File checks
Files over 1 MB or not UTF-8 SHALL be rejected with an explanation.

#### Scenario: Wrong encoding
- **WHEN** the file was saved as Windows-1257
- **THEN** nothing is parsed and the message says to export as CSV UTF-8

