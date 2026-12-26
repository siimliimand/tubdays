"use client";

import { useRouter } from "next/navigation";
import { startTransition, useOptimistic } from "react";
import { PRODUCT_TYPES } from "@/lib/search/constants";
import { t } from "@/lib/i18n";
import { searchUrl, SORT_PARAMS, type SearchQuery, type SortOrder } from "@/lib/search/params";

const SELECT = "rounded-md border border-zinc-300 bg-background px-3 py-2 dark:border-zinc-700";

/** Filters and sorting of the results page. The URL is the state, so a change replaces it. */
export function SearchFilters({ query }: { query: SearchQuery }) {
  const router = useRouter();
  // The controls show the new choice at once, while the server renders the results.
  const [shown, setShown] = useOptimistic(query);
  const hasLocation = Boolean(query.point);

  function update(change: Partial<SearchQuery>) {
    const next = { ...shown, ...change };
    startTransition(() => {
      setShown(next);
      router.replace(searchUrl(next), { scroll: false });
    });
  }

  return (
    <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
      <legend className="sr-only">{t("search.filters.heading")}</legend>
      <label className="flex items-center gap-2">
        {t("search.filters.type")}
        <select
          name="type"
          className={SELECT}
          value={shown.type ?? ""}
          onChange={(event) => update({ type: PRODUCT_TYPES.find((type) => type === event.target.value) })}
        >
          <option value="">{t("search.filters.anyType")}</option>
          {PRODUCT_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`search.type.${type}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 has-disabled:opacity-60">
        <input
          name="delivers"
          type="checkbox"
          disabled={!hasLocation}
          checked={shown.delivers}
          onChange={(event) => update({ delivers: event.target.checked })}
        />
        {t("search.filters.delivers")}
      </label>
      <label className="flex items-center gap-2">
        <input
          name="selfPickup"
          type="checkbox"
          checked={shown.selfPickup}
          onChange={(event) => update({ selfPickup: event.target.checked })}
        />
        {t("search.filters.selfPickup")}
      </label>
      <label className="flex items-center gap-2">
        {t("search.sort.label")}
        <select
          name="sort"
          className={SELECT}
          value={shown.sort}
          onChange={(event) => update({ sort: event.target.value as SortOrder })}
        >
          {(Object.keys(SORT_PARAMS) as SortOrder[]).map((sort) => (
            <option key={sort} value={sort} disabled={sort === "distance" && !hasLocation}>
              {t(`search.sort.${sort}`)}
            </option>
          ))}
        </select>
      </label>
      {!hasLocation && <p className="w-full text-zinc-500">{t("search.filters.needsLocation")}</p>}
    </fieldset>
  );
}
