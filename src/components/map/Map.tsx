"use client";

import dynamic from "next/dynamic";
import { Component, useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import type { MapProps } from "./types";

export type { LatLng, MapMarker, MapOverlay, MapProps } from "./types";

// Leaflet reads `window` on import, so it never runs on the server.
const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div data-testid="map-placeholder" className="h-full w-full" />,
});

/** A map that fails leaves its box empty instead of taking the page with it. */
class WithoutMapOnError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render = () => (this.state.failed ? null : this.props.children);
}

/**
 * Estonia map with company markers. Decorative: always show the same companies as a list next to it.
 * `className` must give the box a size, which the loading placeholder shares (no layout shift).
 */
export default function EstoniaMap({ className = "h-80 w-full", ...props }: MapProps & { className?: string }) {
  // Next.js hides a page that is left and shows it again on the way back. Leaflet's map is destroyed by
  // the hiding and can't be revived, so it is dropped then, as the ref is, and made anew.
  const [box, setBox] = useState<HTMLElement | null>(null);

  return (
    <div className={`relative isolate ${className}`}>
      <p className="sr-only">{t("map.screenReaderNote")}</p>
      <div ref={setBox} aria-hidden="true" className="absolute inset-0">
        <WithoutMapOnError>{box && <LeafletMap {...props} />}</WithoutMapOnError>
      </div>
    </div>
  );
}
