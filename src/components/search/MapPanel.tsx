"use client";

import { buttonClass } from "@/components/ui/Button";
import { useState, useSyncExternalStore } from "react";
import EstoniaMap from "@/components/map/Map";
import type { MapProps } from "@/components/map/types";
import { t } from "@/lib/i18n";

/** Tailwind's `lg`: from here the map sits beside the list. */
export const WIDE_SCREEN = "(min-width: 64rem)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(WIDE_SCREEN);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * The map beside the results; on narrow screens behind a button. A hidden map is not rendered at
 * all, so that a phone downloads no map code or tiles before asking for them.
 */
export function MapPanel(props: MapProps) {
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE_SCREEN).matches,
    () => false,
  );
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3 lg:sticky lg:top-4">
      <button
        type="button"
        className={buttonClass("secondary", "self-start lg:hidden")}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {t(open ? "search.map.hide" : "search.map.show")}
      </button>
      {(wide || open) && <EstoniaMap className="h-80 w-full lg:h-[70vh]" {...props} />}
    </div>
  );
}
