## ADDED Requirements

### Requirement: Units and blocks
A linked user who accepted the company terms SHALL be able to add, rename and deactivate units of their products, set
buffers, and block and free days per unit. Changes to another company MUST be refused.

#### Scenario: Block a weekend
- **WHEN** the company blocks 12–13 June for unit 1
- **THEN** unit 1 is busy on those days and unit 2 is not

#### Scenario: Block across the end of summer time
- **WHEN** 2027-10-31 is blocked
- **THEN** the block covers that whole Tallinn day of 25 hours

#### Scenario: Not yours
- **WHEN** a user posts a block for a unit of another company
- **THEN** it is refused and nothing changes

### Requirement: Booking settings
The company SHALL set delivery hours, a pick-up time, rental terms and a cancellation policy, starting from templates.

#### Scenario: Times in the wrong order
- **WHEN** delivery ends before it starts
- **THEN** the form is refused with the reason

### Requirement: Readiness and switch
Booking SHALL be on only when the admin admitted the company, the company turned it on and nothing required is missing.
The dashboard SHALL list what is missing.

#### Scenario: Not admitted
- **WHEN** a ready company is not admitted to the pilot
- **THEN** it cannot turn booking on

#### Scenario: Rates go stale
- **WHEN** all rates of an enabled company pass 180 days
- **THEN** booking behaves as off and the dashboard says why

#### Scenario: Unassigned calendar
- **WHEN** a linked calendar has no unit
- **THEN** booking cannot be turned on

### Requirement: No ranking advantage
Being admitted to or turning on booking SHALL NOT change a company's place in results.

#### Scenario: Two equal companies
- **WHEN** they differ only in booking being on
- **THEN** the best-match order is the same as with both off
