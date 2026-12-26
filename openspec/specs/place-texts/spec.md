# place-texts Specification

## Purpose
Let the admin give each town and county page its own text, so that the pages are not near-identical. Implemented in `src/app/admin/places/` and `src/lib/places-admin/`.
## Requirements
### Requirement: Edit place texts
`/admin/places` SHALL list every place with its company count and whether it has text, and SHALL let the admin save or clear
a plain text of at most 3,000 characters, shown on the public page at once.

#### Scenario: Save
- **WHEN** a text for Keila is saved
- **THEN** `/tynni-rent/keila` shows it

#### Scenario: Markup
- **WHEN** the text contains `<script>`
- **THEN** the page shows it as characters

#### Scenario: Clear
- **WHEN** the field is emptied
- **THEN** the page shows no text block

#### Scenario: Not the admin
- **WHEN** the save action is posted without a valid Access token outside local development
- **THEN** nothing changes

### Requirement: Unique texts
The system SHALL refuse a text that equals another place's text after ignoring case, spacing and the two places' names.

#### Scenario: Copy and rename
- **WHEN** Saue's text is saved for Keila with only the town name changed
- **THEN** it is refused and names Saue

### Requirement: Facts while writing
The editor SHALL show the current company count, lowest public price and nearest company for the place.

#### Scenario: Empty place
- **WHEN** no company serves it
- **THEN** the editor says the page stays `noindex` whatever the text
