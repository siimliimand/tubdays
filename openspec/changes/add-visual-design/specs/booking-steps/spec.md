## ADDED Requirements

### Requirement: Three steps
The booking form SHALL ask for product and days, then delivery and extras, then contact details and consent. It SHALL show the
step number and keep what was entered when the customer moves between steps.

#### Scenario: Going back
- **WHEN** the customer uses the browser's Back button in step 3
- **THEN** step 2 opens with everything still filled in

#### Scenario: Step not complete
- **WHEN** the customer continues without choosing days
- **THEN** step 1 stays open and says what is missing

#### Scenario: Error from the server
- **WHEN** the address is refused on submit
- **THEN** step 2 opens with the error at the address, and focus moves there

#### Scenario: Arriving with dates
- **WHEN** the customer comes from a search with dates
- **THEN** those days are already chosen, if they are free

### Requirement: Choosing days
Step 1 SHALL show a month with free and taken days for the chosen product, usable by keyboard. It MUST NOT say why a day is
taken. The server SHALL still check the days on submit.

#### Scenario: One day
- **WHEN** the customer picks 23 and 24 January
- **THEN** the form says that the rental is one day and that the return day is not charged

#### Scenario: Range over a taken day
- **WHEN** a taken day lies between the chosen start and end
- **THEN** the range is refused with an explanation

#### Scenario: Return on the day another rental starts
- **WHEN** the unit is free until the return time on a day when another rental starts
- **THEN** the day can be chosen as the return day

#### Scenario: Summer time change
- **WHEN** a rental spans 2027-03-28
- **THEN** the days shown and charged are calendar days in Europe/Tallinn

### Requirement: Running price
Every step SHALL show the price of what is chosen so far. Before the address is known it SHALL be labelled as without
delivery. The full price with its lines SHALL be shown next to the submit button.

#### Scenario: Before the address
- **WHEN** a 98 € tub and one day are chosen in step 1
- **THEN** "98 €" is shown, labelled as without delivery

#### Scenario: Price changes before submitting
- **WHEN** the company changes its rates while the form is open
- **THEN** the request is refused and the new price is shown

### Requirement: Terms before the request
The company's rental and cancellation terms SHALL be readable in step 3 before the consent box, and the provider, the contract
partner and that payment goes directly to the company SHALL be stated there.

#### Scenario: Without consent
- **WHEN** the customer submits without ticking the box
- **THEN** nothing is sent and the box is marked

### Requirement: After sending
The page SHALL say that the days are not held until the emailed link is used, that the link works for 1 hour, and what
happens next.

#### Scenario: Sent
- **WHEN** the request is accepted
- **THEN** the page shows the three next steps, starting with the email

### Requirement: Steps in the widget
In the widget the steps SHALL work the same, without anything fixed to the bottom of the frame, and SHALL use the company's
colour.

#### Scenario: Next step in a frame
- **WHEN** the customer continues to step 2 in an embedded widget
- **THEN** the frame fits the step and its heading is in view

#### Scenario: Light company colour
- **WHEN** `data-color` is `#ffee00`
- **THEN** the button text is dark
