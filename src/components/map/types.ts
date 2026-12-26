import type { GeoJsonObject } from "geojson";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface MapMarker extends LatLng {
  id: string;
  name: string;
  /** Short text shown on the marker, e.g. a price. */
  label?: string;
}

export type MapOverlay =
  | { type: "circle"; center: LatLng; radiusKm: number }
  | { type: "geojson"; data: GeoJsonObject };

export interface MapProps {
  /** Tile archive URL, from `getTilesUrl()` in a server component. */
  tilesUrl: string;
  markers?: MapMarker[];
  customerLocation?: LatLng;
  overlay?: MapOverlay;
  selectedId?: string;
  onSelect?: (companyId: string) => void;
}
