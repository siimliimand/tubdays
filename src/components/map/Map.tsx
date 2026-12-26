"use client";

import dynamic from "next/dynamic";
import { t } from "@/lib/i18n";
import type { MapProps } from "./types";

export type { LatLng, MapMarker, MapOverlay, MapProps } from "./types";

// Leaflet reads `window` on import, so it never runs on the server.
const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div data-testid="map-placeholder" className="h-full w-full bg-zinc-100 dark:bg-zinc-900" />,
});

/**
 * Estonia map with company markers. Decorative: always show the same companies as a list next to it.
 * `className` must give the box a size, which the loading placeholder shares (no layout shift).
 */
export default function EstoniaMap({ className = "h-80 w-full", ...props }: MapProps & { className?: string }) {
  return (
    <div className={`relative isolate ${className}`}>
      <p className="sr-only">{t("map.screenReaderNote")}</p>
      <div aria-hidden="true" className="absolute inset-0">
        <LeafletMap {...props} />
      </div>
    </div>
  );
}
