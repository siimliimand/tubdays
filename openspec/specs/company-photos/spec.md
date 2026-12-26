# company-photos Specification

## Purpose
Companies show their own photos, served resized and without location or camera metadata. Implemented in `src/lib/photos/`, `src/components/photos/`, `src/app/minu/[slug]/fotod/` and `src/app/photos/`.
## Requirements
### Requirement: Upload
A linked user who accepted the company terms SHALL be able to upload JPEG, PNG or WebP photos up to 10 MB, at most 8 per
company, after confirming the right to publish them.

#### Scenario: Disguised file
- **WHEN** an HTML file named `tub.jpg` is uploaded
- **THEN** it is refused and nothing is stored

#### Scenario: Ninth photo
- **WHEN** a company has 8 photos
- **THEN** another is refused

#### Scenario: No confirmation or wrong origin
- **WHEN** the rights box is not ticked, or the request comes from another site
- **THEN** it is refused

### Requirement: Processing
Published photos MUST NOT carry location or camera metadata, and SHALL be resized to a card and a page size without
enlarging.

#### Scenario: Phone photo
- **WHEN** a photo with GPS data is uploaded
- **THEN** neither served size contains it, and the picture is upright

### Requirement: Display
The company page SHALL show the photos in the chosen order with alternative text, and cards SHALL show the first. Pages
without photos SHALL look complete.

#### Scenario: Reorder
- **WHEN** the second photo is moved first
- **THEN** cards show it

#### Scenario: Hidden company
- **WHEN** a company is hidden or removed
- **THEN** its photo URLs answer 404

### Requirement: Removal
The user and the admin SHALL be able to delete a photo; it SHALL leave pages at once and storage with it.

#### Scenario: Admin removes
- **WHEN** the admin deletes a photo
- **THEN** its row and both files are gone

#### Scenario: Orphan
- **WHEN** an object older than a day has no row
- **THEN** the daily job deletes it

