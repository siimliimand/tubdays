# admin-companies Specification

## Purpose
Listing, editing, hiding and removing companies and recording outreach under `/admin`.
## Requirements
### Requirement: Company list and editing
The admin SHALL list companies with status and outreach status, search by name, filter by either status, and edit details, location, status, products, from-prices, service areas and delivery, rejecting invalid values with a message per field.

#### Scenario: Invalid value
- **WHEN** the latitude is outside Estonia or a price is not positive
- **THEN** nothing is saved and the field is marked

#### Scenario: Claimed by email
- **WHEN** the admin saves a company as claimed
- **THEN** its data source becomes `company` and a later import does not overwrite it

### Requirement: Removal
The admin SHALL hide or remove a company, after confirmation, without deleting its rows.

#### Scenario: Removal survives import
- **WHEN** a removed company is in a later CSV
- **THEN** it stays removed

### Requirement: Outreach
The admin SHALL record outreach status, channel, date, notes and "do not contact", and show who to contact next.

#### Scenario: Objection
- **WHEN** "do not contact" is set
- **THEN** the company never appears in the next-to-contact list

### Requirement: Public pages updated
A successful change SHALL revalidate the directory cache.

#### Scenario: Hide
- **WHEN** a company is hidden
- **THEN** the `directory` tag is revalidated

