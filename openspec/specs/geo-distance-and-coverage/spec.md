# geo-distance-and-coverage Specification

## Purpose
Straight-line distance, bounding box prefilter and service area coverage (radius, county, polygon). Implemented as pure functions in `src/lib/geo/`.
## Requirements
### Requirement: Great-circle distance
The system SHALL calculate the distance between two WGS84 points with the haversine formula (Earth radius 6371.0088 km), returned in kilometres.

#### Scenario: Tallinn to Tartu
- **WHEN** distance is calculated between Tallinn (59.437, 24.7536) and Tartu (58.378, 26.729)
- **THEN** the result is between 155 and 170 km

#### Scenario: Same point
- **WHEN** both points are identical
- **THEN** the distance is 0

### Requirement: Bounding box prefilter
The system SHALL compute a latitude/longitude bounding box that contains every point within a given radius of a centre point, for use as a cheap SQL prefilter.

#### Scenario: Box contains the circle
- **WHEN** a box is computed for radius 50 km around a point
- **THEN** every point at distance ≤ 50 km from the centre lies inside the box

### Requirement: Service area coverage
Given a customer point and a company's service area, the system SHALL return `{ covered: boolean, distanceKm }`, where `distanceKm` is measured from the company's base location. Coverage rules:
- `radius`: covered if distance ≤ radiusKm
- `county`: covered if the point's county code is in the company's county list
- `polygon`: covered if the point is inside the GeoJSON Polygon/MultiPolygon (holes excluded)
A company MAY have several areas; it is covered if any area covers the point.

#### Scenario: Radius boundary
- **WHEN** radiusKm is 50 and the distance is exactly 50.0 km
- **THEN** covered is true

#### Scenario: Point in a polygon hole
- **WHEN** the point lies inside a hole of the service polygon
- **THEN** covered is false

#### Scenario: Several areas
- **WHEN** a company has a 30 km radius and also the county list ["EE-74"] (Saare), and the point is in Kuressaare 150 km away
- **THEN** covered is true

### Requirement: County of a point
The system SHALL determine a point's county code from the address search result when available, otherwise from the nearest place in the curated dataset.

#### Scenario: From address result
- **WHEN** the address search result includes a county
- **THEN** that county code is used

