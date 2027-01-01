"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { searchUrl, type SearchQuery } from "@/lib/search/params";
import type { Place } from "@/lib/search/places";
import { PlaceField, type PlaceFieldHandle } from "./PlaceField";

/** The place of the results page. Choosing one shows its results at once and keeps the filters. */
export function ResultsPlace({ query }: { query: SearchQuery }) {
  const router = useRouter();
  const field = useRef<PlaceFieldHandle>(null);

  const show = (place?: Place) => router.push(searchUrl({ ...query, label: place?.label, point: place?.point }));

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        const settled = field.current!.settle();
        // A chosen place is on its way already; an emptied field shows every company.
        if (settled && !settled.place) show();
      }}
    >
      <PlaceField
        handle={field}
        place={query.point && { label: query.label, point: query.point }}
        onChoose={(place) => place && show(place)}
      />
    </form>
  );
}
