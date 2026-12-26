"use client";

import { useEffect, useRef } from "react";
import { cleanFrom } from "@/lib/referral/from";
import type { TrackViewProps } from "./types";

/** Counts one view of a company page per page load. Renders nothing. */
export function TrackView({ slug, from }: TrackViewProps) {
  // Effects run again in development and when a hidden page is shown again; the ref survives both.
  const sent = useRef<string | null>(null);

  useEffect(() => {
    if (sent.current === slug) return;
    sent.current = slug;
    fetch(`/api/companies/${encodeURIComponent(slug)}/view`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: cleanFrom(from) }),
      keepalive: true,
    }).catch(() => {});
  }, [slug, from]);

  return null;
}
