"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./map.css";
import { PMTiles } from "pmtiles";
import { leafletLayer } from "protomaps-leaflet";
import { useEffect, useMemo } from "react";
import { Circle, GeoJSON, MapContainer, Marker, useMap } from "react-leaflet";
import { PAINT_RULES, WATER } from "./style";
import type { MapMarker, MapOverlay, MapProps } from "./types";

const ATTRIBUTION =
  '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> | <a href="https://protomaps.com">Protomaps</a>';
const ESTONIA: L.LatLngBoundsLiteral = [
  [57.5, 21.7],
  [59.75, 28.25],
];
const FIT_OPTIONS: L.FitBoundsOptions = { padding: [24, 24], maxZoom: 13 };

export default function LeafletMap({ tilesUrl, markers = [], customerLocation, overlay, selectedId, onSelect }: MapProps) {
  // A string, so that the view is refitted only when positions change, not on every parent render.
  const fitKey = JSON.stringify({
    points: [...markers, ...(customerLocation ? [customerLocation] : [])].map((p) => [p.lat, p.lng]),
    overlay,
  });

  return (
    <MapContainer
      className="h-full w-full"
      bounds={ESTONIA}
      minZoom={6}
      maxZoom={18}
      // The map is hidden from screen readers, so it takes no keyboard focus either.
      keyboard={false}
    >
      <Attribution />
      <BaseLayer tilesUrl={tilesUrl} />
      <FitBounds fitKey={fitKey} />
      <OutOfTabOrder />
      {overlay?.type === "circle" && (
        <Circle center={overlay.center} radius={overlay.radiusKm * 1000} interactive={false} />
      )}
      {overlay?.type === "geojson" && (
        // react-leaflet does not update GeoJSON data in place; a new key redraws it.
        <GeoJSON key={JSON.stringify(overlay.data)} data={overlay.data} interactive={false} />
      )}
      {markers.map((marker) => (
        <CompanyMarker key={marker.id} marker={marker} selected={marker.id === selectedId} onSelect={onSelect} />
      ))}
      {customerLocation && (
        <Marker position={customerLocation} icon={customerIcon} interactive={false} keyboard={false} zIndexOffset={-1000} />
      )}
    </MapContainer>
  );
}

/** Added to the map itself, not the tile layer, so it shows even if the tiles fail to load. */
function Attribution() {
  const map = useMap();
  useEffect(() => {
    map.attributionControl.addAttribution(ATTRIBUTION);
    return () => void map.attributionControl.removeAttribution(ATTRIBUTION);
  }, [map]);
  return null;
}

function BaseLayer({ tilesUrl }: { tilesUrl: string }) {
  const map = useMap();
  useEffect(() => {
    let layer: L.Layer | undefined;
    let removed = false;
    const archive = new PMTiles(tilesUrl);
    archive
      .getHeader()
      .then(({ maxZoom }) => {
        if (removed) return;
        const base = leafletLayer({
          url: archive,
          // Zooming past the archive's deepest level scales its vectors instead of requesting missing tiles.
          maxDataZoom: maxZoom,
          flavor: "light",
          lang: "et",
          attribution: "",
        });
        base.paintRules = PAINT_RULES;
        base.backgroundColor = WATER;
        layer = base as unknown as L.Layer;
        layer.addTo(map);
      })
      .catch((error) => console.error("Map tiles failed to load", error));
    return () => {
      removed = true;
      layer?.remove();
    };
  }, [map, tilesUrl]);
  return null;
}

function FitBounds({ fitKey }: { fitKey: string }) {
  const map = useMap();
  useEffect(() => {
    const { points, overlay } = JSON.parse(fitKey) as { points: L.LatLngTuple[]; overlay?: MapOverlay };
    const bounds = L.latLngBounds(points);
    if (overlay?.type === "circle") bounds.extend(L.latLng(overlay.center).toBounds(overlay.radiusKm * 2000));
    if (overlay?.type === "geojson") bounds.extend(L.geoJSON(overlay.data).getBounds());
    map.fitBounds(bounds.isValid() ? bounds : ESTONIA, { ...FIT_OPTIONS, animate: false });
  }, [map, fitKey]);
  return null;
}

/** Takes Leaflet's zoom buttons and attribution links out of the tab order; they stay clickable. */
function OutOfTabOrder() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    const apply = () =>
      container.querySelectorAll("a[href], button").forEach((el) => el.setAttribute("tabindex", "-1"));
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [map]);
  return null;
}

/** Div icons keep markers free of image requests. Text is set as text, never as HTML. */
function divIcon(className: string, text = "") {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return L.divIcon({ html: element, className: "portal-marker", iconSize: [0, 0] });
}

const customerIcon = divIcon("portal-marker__customer");

function CompanyMarker({
  marker,
  selected,
  onSelect,
}: {
  marker: MapMarker;
  selected: boolean;
  onSelect?: (companyId: string) => void;
}) {
  const icon = useMemo(
    () => divIcon(`portal-marker__company${selected ? " portal-marker__company--selected" : ""}`, marker.label),
    [marker.label, selected],
  );
  return (
    <Marker
      position={[marker.lat, marker.lng]}
      icon={icon}
      title={marker.name}
      keyboard={false}
      zIndexOffset={selected ? 1000 : 0}
      eventHandlers={{ click: () => onSelect?.(marker.id) }}
    />
  );
}
