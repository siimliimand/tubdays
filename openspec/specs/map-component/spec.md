# map-component Specification

## Purpose
The reusable, client-only Estonia map used by search, town and company pages: markers, overlays, attribution and accessibility. Implemented in `src/components/map/`.
## Requirements
### Requirement: Client-only map
The map component SHALL render only in the browser (no server rendering of Leaflet) and SHALL show a fixed-size placeholder while loading, so the page layout doesn't shift.

#### Scenario: Server render
- **WHEN** a page with the map is server-rendered
- **THEN** the HTML contains the placeholder and no Leaflet code runs on the server

### Requirement: Markers and overlays
The component SHALL accept props for: company markers (id, name, lat, lng, optional label), an optional customer location, an optional service-area overlay (circle with radius in km, or GeoJSON), and a selected company id. It SHALL fit the view to all given markers and overlays, with a sensible maximum zoom.

#### Scenario: Fit to markers
- **WHEN** markers in Tallinn and Tartu are given
- **THEN** the initial view shows both

#### Scenario: Marker click
- **WHEN** a user clicks a company marker
- **THEN** the component calls `onSelect(companyId)`

### Requirement: Attribution always visible
Every rendered map SHALL show "© OpenStreetMap contributors" (linked) and Protomaps attribution.

#### Scenario: Attribution present
- **WHEN** the map renders
- **THEN** the attribution control contains the OpenStreetMap credit

### Requirement: Map is not the only way to get information
Pages SHALL NOT rely on the map alone. The component SHALL be hidden from screen readers (`aria-hidden`, with a text label explaining that the list contains the same information), and keyboard focus SHALL NOT be trapped in the map.

#### Scenario: Screen reader
- **WHEN** a screen reader user reaches the map
- **THEN** it's announced as a decorative map, and the list of companies is the main content

### Requirement: No third-party requests
The map SHALL load tiles, styles, fonts and icons only from the portal's own origin.

#### Scenario: Network check
- **WHEN** the map loads in a browser
- **THEN** no requests go to domains other than the portal's own

