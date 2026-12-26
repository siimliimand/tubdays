"use client";

import { useEffect, useRef } from "react";
import type { Availability } from "@/lib/calendar/types";
import type { MetricsBody } from "@/lib/metrics/body";
import { searchKey } from "@/lib/metrics/search-key";
import type { SearchQuery } from "@/lib/search/params";

/** Searches already counted since the page was loaded. In memory only: no cookie or storage. */
const counted = new Set<string>();

/** Counting must never get in the way of searching or of following a link. */
function send(body: MetricsBody) {
  try {
    navigator.sendBeacon("/api/metrics", JSON.stringify(body));
  } catch {}
}

/**
 * Counts each search once, and clicks on the results of a dated one. Wraps the result list, where every result of a
 * dated search carries `data-availability`.
 */
export function SearchMetrics({ query, children }: { query: SearchQuery; children: React.ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  const key = searchKey(query);
  const dated = query.date !== undefined;
  const located = query.point !== undefined;

  useEffect(() => {
    if (key === null || counted.has(key)) return;
    counted.add(key);
    const shown = (value: Availability) => list.current!.querySelectorAll(`[data-availability="${value}"]`).length;
    send({
      kind: "search",
      dated,
      located,
      ...(dated && { shown: { free: shown("free"), booked: shown("booked"), unknown: shown("unknown") } }),
    });
  }, [key, dated, located]);

  function onClick({ target, type, button }: React.MouseEvent) {
    // A middle click opens the link too; a right click does not.
    if (type === "auxclick" && button !== 1) return;
    const link = (target as Element).closest("a[href]");
    const availability = link?.closest<HTMLElement>("[data-availability]")?.dataset.availability;
    if (availability) send({ kind: "click", availability: availability as Availability });
  }

  return (
    <div ref={list} className="contents" onClick={onClick} onAuxClick={onClick}>
      {children}
    </div>
  );
}
