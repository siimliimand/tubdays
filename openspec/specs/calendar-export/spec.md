# calendar-export Specification

## Purpose
A company sees portal bookings in its own calendar app through a secret iCal link, and learns when a confirmed booking overlaps that calendar. Implemented in `src/lib/calendar-export/`, `src/app/ical/`, `src/app/minu/[slug]/eksport/` and `src/components/calendar-export/`.
## Requirements
### Requirement: Secret export links
A linked user SHALL be able to create and revoke iCal links for the company or one unit. The system MUST NOT store the
token in readable form or put customer data in the file.

#### Scenario: Subscribe
- **WHEN** a calendar app fetches the link
- **THEN** it gets the company's bookings and blocks, without names, phones or addresses

#### Scenario: Revoked
- **WHEN** the link is revoked or replaced
- **THEN** the old one answers 404

#### Scenario: Summer time
- **WHEN** a booking spans 2027-10-31
- **THEN** its times show the correct Tallinn hours

#### Scenario: Cancelled booking
- **WHEN** a booking is cancelled
- **THEN** the next fetch no longer has it

### Requirement: No echo
The import SHALL ignore events exported by the portal.

#### Scenario: Re-imported
- **WHEN** a linked calendar contains an exported booking
- **THEN** it adds no busy time and raises no conflict

### Requirement: Conflicts
The system SHALL flag a confirmed future booking that overlaps busy time in its unit's calendar, email the company once
and change neither. The flag (dashboard and bookings page) and the email SHALL name the calendar and the time of the
overlapping busy time and say how to resolve it.

#### Scenario: Clash
- **WHEN** a sync brings an event over a confirmed booking
- **THEN** the dashboard shows the clash and one email is sent

#### Scenario: Explained
- **WHEN** a clash is shown
- **THEN** the company sees the booking, the calendar's name and event time, and what to do if it is the same booking,
  a wrong calendar entry or a double booking

#### Scenario: Touching
- **WHEN** the event ends exactly when the rental starts
- **THEN** there is no clash

#### Scenario: Dismissed
- **WHEN** the company says it is the same booking
- **THEN** it is not flagged or emailed again

