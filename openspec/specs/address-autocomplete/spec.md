# address-autocomplete Specification

## Purpose
Server-side address lookup through In-ADS for the search box. Implemented in `src/app/api/address/`.
## Requirements
### Requirement: Server-side address lookup
`GET /api/address` SHALL return suggestions from In-ADS through the server, cached, and SHALL NOT forward the visitor's headers or IP address.

#### Scenario: Short query
- **WHEN** `q` has three characters and `manual` is not set
- **THEN** the result is empty and In-ADS is not called

#### Scenario: Cached
- **WHEN** the same query is made twice
- **THEN** In-ADS is called once

#### Scenario: Service down
- **WHEN** In-ADS times out
- **THEN** the response is `{ ok: false }` with status 200 or 503, and the search box offers the town picker

### Requirement: Rate limit
The route SHALL answer 429 to a client over 30 requests a minute.

#### Scenario: Flood
- **WHEN** a client makes a 31st request within a minute
- **THEN** it gets 429 and In-ADS is not called

### Requirement: Polite typing
The box SHALL wait for a 500 ms pause before looking up.

#### Scenario: Fast typing
- **WHEN** ten characters are typed without a pause
- **THEN** one request is made

