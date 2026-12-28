## MODIFIED Requirements

### Requirement: Availability of a company
For a date range the system SHALL answer `free` if at least one unit is known to be free for all of it, `booked` if
every unit is known to be busy, and `unknown` otherwise. A feed is trusted when its last successful sync is at most 24
hours old. A company without units counts each feed as one unit. A company with units counts each active unit, busy from
its feed, its blocks or its bookings; a unit without a feed is known only while booking is on.

#### Scenario: One of two tubs
- **WHEN** one feed is busy and the other free
- **THEN** the company is `free`

#### Scenario: Stale feed
- **WHEN** the only feed last synced 25 hours ago
- **THEN** the company is `unknown`

#### Scenario: Warnings
- **WHEN** a feed with warnings shows no busy time
- **THEN** it does not make the company `free`

#### Scenario: Day boundaries
- **WHEN** a busy time ends at 00:00 Tallinn time on the chosen day
- **THEN** that day is free

#### Scenario: Summer time change
- **WHEN** the chosen day is 2027-03-28
- **THEN** it covers that Tallinn day, 23 hours

#### Scenario: Block without a calendar
- **WHEN** booking is on, the only unit has no feed and the chosen day is blocked
- **THEN** the company is `booked`

#### Scenario: Unit not known
- **WHEN** booking is off and the only unit has no feed
- **THEN** the company is `unknown`
