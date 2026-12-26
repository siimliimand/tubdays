"use client";

import { useState } from "react";
import EstoniaMap, { type MapMarker } from "@/components/map/Map";

// Made-up companies, for testing only.
const MARKERS: MapMarker[] = [
  { id: "tallinn", name: "Testfirma Tallinn", lat: 59.437, lng: 24.7536, label: "80 €" },
  { id: "tartu", name: "Testfirma Tartu", lat: 58.378, lng: 26.729, label: "70 €" },
  { id: "parnu", name: "Testfirma Pärnu", lat: 58.3859, lng: 24.4971 },
  { id: "kuressaare", name: "Testfirma Kuressaare", lat: 58.253, lng: 22.4851 },
];

export function MapDemo({ tilesUrl }: { tilesUrl: string }) {
  const [selectedId, setSelectedId] = useState<string>();
  const [showArea, setShowArea] = useState(false);
  const tartu = MARKERS[1];

  return (
    <>
      <label className="flex gap-2">
        <input type="checkbox" checked={showArea} onChange={(event) => setShowArea(event.target.checked)} />
        Tartu service area (50 km) and customer location
      </label>
      <EstoniaMap
        className="h-[60vh] w-full"
        tilesUrl={tilesUrl}
        markers={MARKERS}
        selectedId={selectedId}
        onSelect={setSelectedId}
        overlay={showArea ? { type: "circle", center: tartu, radiusKm: 50 } : undefined}
        customerLocation={showArea ? { lat: 58.5, lng: 26.4 } : undefined}
      />
      <ul>
        {MARKERS.map((marker) => (
          <li key={marker.id}>
            <button type="button" aria-pressed={marker.id === selectedId} onClick={() => setSelectedId(marker.id)}>
              {marker.name}
              {marker.id === selectedId && " (selected)"}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
