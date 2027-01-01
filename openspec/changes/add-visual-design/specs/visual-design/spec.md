## ADDED Requirements

### Requirement: One look
Every public, booking and dashboard page SHALL use the shared colours, font and components, and SHALL show the brand as
"TubDays". Pages on a company's own channels SHALL keep the company first and TubDays only in
the "powered by" line and where the contract names the intermediary.

#### Scenario: Header
- **WHEN** a public page is opened
- **THEN** the header shows TubDays and links to prices, the page for companies and sign-in

#### Scenario: Phone with a dark theme
- **WHEN** the visitor's device prefers dark
- **THEN** the page is shown in the light theme with readable text and form fields

#### Scenario: Booking link of a company
- **WHEN** `/broneeri/<slug>` is opened
- **THEN** there is no portal header and no link to other companies

### Requirement: Picture for every company
A company without a photo SHALL be shown with the illustration of its first product type, or of a sauna and a tub when it rents both, the same for every company of
that type. A photo SHALL always take its place.

#### Scenario: No photo
- **WHEN** a company with a wood-fired tub has no photo
- **THEN** its card and page show the wood-fired tub illustration

#### Scenario: Photo added
- **WHEN** the company uploads its first photo
- **THEN** the photo replaces the illustration

#### Scenario: No known product
- **WHEN** a company has no products or only "other"
- **THEN** the wood-fired tub illustration is shown

### Requirement: Readable and easy to tap
Text SHALL have a contrast of at least 4.5:1 (3:1 from 24 px), controls SHALL be at least 44 px high, and no state SHALL be
shown by colour alone. No page SHALL scroll sideways at 360 px width.

#### Scenario: Booked day
- **WHEN** a day is not free
- **THEN** it is struck through as well as coloured

#### Scenario: Narrow phone
- **WHEN** any public, booking or dashboard page is opened at 360 px
- **THEN** nothing is cut off and the page does not scroll sideways

### Requirement: Form of address
Interface texts and booking emails to customers SHALL use "sina". Terms, the privacy page and invitations SHALL use "teie".

#### Scenario: Booking form
- **WHEN** a customer books
- **THEN** every label, hint, error and email addresses them as "sina"
