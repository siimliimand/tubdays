# estonian-places Specification

## Purpose
The curated counties, towns and holiday areas behind the town pages, their stable slugs and nearest-place lookup. Data in `src/data/places-ee.ts`, built by `scripts/places/build.mjs`.
## Requirements
### Requirement: Curated places dataset
The system SHALL include a typed dataset of Estonian places used for town pages: all 15 counties (type `county`), the towns listed in docs/02 §2.6 (type `town`), and holiday areas (type `area`). Each entry SHALL have: `slug`, `name` (Estonian), `type`, `countyCode`, `lat`, `lng`, and for areas an optional GeoJSON boundary. The dataset SHALL record its data source and the date it was compiled.

#### Scenario: Every county present
- **WHEN** the dataset is loaded
- **THEN** it contains exactly 15 entries of type `county` with distinct county codes

#### Scenario: Coordinates inside Estonia
- **WHEN** the dataset is validated
- **THEN** every point lies within the bounding box lat 57.5–59.8, lng 21.7–28.3

### Requirement: Unique, stable slugs
Slugs SHALL be lowercase ASCII produced by the Estonian slug function, SHALL be unique across the dataset, and SHALL NOT change once published (renames add a redirect entry instead).

#### Scenario: Diacritics
- **WHEN** slugifying "Võru", "Pärnu", "Jõhvi", "Türi", "Lääne-Viru maakond"
- **THEN** the results are "voru", "parnu", "johvi", "turi", "laane-viru-maakond"

#### Scenario: Duplicate slug rejected
- **WHEN** the dataset validation finds two entries with the same slug
- **THEN** the validation test fails and names both entries

### Requirement: Nearest place
The system SHALL return the nearest place of a given type to a point.

#### Scenario: Nearest town
- **WHEN** looking up the nearest `town` to a point 2 km from Viljandi's centre
- **THEN** the result is Viljandi

