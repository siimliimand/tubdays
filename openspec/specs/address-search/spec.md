# address-search Specification

## Purpose
Look up Estonian addresses through In-ADS and return WGS84 suggestions, within its terms of use, without sending user data. Implemented in `src/lib/geo/`.
## Requirements
### Requirement: Address autocomplete
The system SHALL provide `searchAddress(query, options)` that calls the In-ADS address service and returns up to N suggestions, each with a display label, WGS84 `lat`/`lng`, settlement name and county code.

#### Scenario: Normal query
- **WHEN** the query is "Rüütli 1, Tartu"
- **THEN** suggestions with labels and WGS84 coordinates in Estonia are returned

#### Scenario: Too short query
- **WHEN** the query is shorter than 4 characters after trimming, or shorter than 3 when the user started the search
- **THEN** an empty list is returned without calling In-ADS

### Requirement: WGS84 coordinates
Returned coordinates SHALL be WGS84. If In-ADS returns only L-EST97 (EPSG:3301) coordinates, the client SHALL convert them with an L-EST97 → WGS84 conversion accurate to within 1 metre.

#### Scenario: Conversion accuracy
- **WHEN** a known L-EST97 reference point is converted
- **THEN** the result is within 1 m of its published WGS84 coordinates

### Requirement: Resilient external calls
The client SHALL use a timeout (default 3 s), SHALL NOT throw on network or format errors (it returns `{ ok: false, reason }`), and SHALL accept a cache interface (`get`/`put` with TTL) so the API route can cache results in KV.

#### Scenario: Service down
- **WHEN** In-ADS does not answer within the timeout
- **THEN** the result is `{ ok: false, reason: "TIMEOUT" }`

#### Scenario: Cached query
- **WHEN** the same normalised query was answered within the cache TTL
- **THEN** the cached result is returned and In-ADS is not called

### Requirement: Minimal data sent
Only the typed address text SHALL be sent to In-ADS; no user identifiers, IP addresses or cookies.

#### Scenario: Request contents
- **WHEN** a request to In-ADS is made
- **THEN** it contains only the query and fixed service parameters

