"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useRef, useState, type ReactNode } from "react";
import { buttonClass } from "@/components/ui/Button";
import { CONTROL } from "@/components/ui/Field";
import { formatDays, message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import type { LocalDate } from "@/lib/pricing/types";
import { parseSearchType, SEARCH_TYPES } from "@/lib/search/constants";
import { searchUrl, SORT_PARAMS, type SearchQuery, type SortOrder } from "@/lib/search/params";
import { PATHS } from "@/lib/seo/url";

/**
 * Dates, filters and sorting of the results page, each behind a button. The URL is the state, so a change
 * replaces it at once. It is also a plain form named after the URL's parameters, which works without scripts.
 */
export function SearchFilters({ query, today }: { query: SearchQuery; today: LocalDate }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  // The controls show the new choice at once, while the server renders the results.
  const [shown, setShown] = useOptimistic(query);
  const { point } = query;

  function update(change: Partial<SearchQuery>) {
    const next = { ...shown, ...change };
    startTransition(() => {
      setShown(next);
      router.replace(searchUrl(next), { scroll: false });
    });
  }

  const close = () => form.current?.querySelectorAll("details[open]").forEach((panel) => panel.removeAttribute("open"));
  useEffect(() => {
    const outside = (event: PointerEvent) => !form.current?.contains(event.target as Node) && close();
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  const used = [shown.type, shown.delivers, shown.selfPickup, shown.onlyFree].filter(Boolean).length;
  const types = [...new Set([...SEARCH_TYPES, ...(shown.type ? [shown.type] : [])])];

  return (
    <form
      ref={form}
      action={PATHS.search}
      aria-label={t("search.filters.heading")}
      className="relative flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        const panel = (event.target as Element).closest("details[open]");
        close();
        panel?.querySelector("summary")?.focus();
      }}
    >
      {point && (
        <>
          {query.label && <input type="hidden" name="asukoht" value={query.label} />}
          <input type="hidden" name="lat" value={point.lat} />
          <input type="hidden" name="lng" value={point.lng} />
          {point.countyCode && <input type="hidden" name="mk" value={point.countyCode} />}
        </>
      )}

      <Panel button={shown.date ? formatDays(shown.date, shown.until) : t("calendar.search.date")}>
        <DateInput
          name="kuupaev"
          label={t("estimate.calculator.from")}
          value={shown.date}
          min={today}
          onChange={(date) =>
            update({
              date,
              until: date && shown.until && shown.until > date ? shown.until : undefined,
              onlyFree: Boolean(date) && shown.onlyFree,
            })
          }
        />
        <DateInput
          name="kuni"
          label={t("estimate.calculator.to")}
          value={shown.until}
          min={shown.date ?? today}
          onChange={(until) => update({ until })}
        />
      </Panel>

      <Panel button={used ? message("search.filters.count", { count: used }) : t("search.filters.button")}>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("search.filters.type")}
          <select
            name="tyyp"
            className={CONTROL}
            value={shown.type ?? ""}
            onChange={(event) => update({ type: parseSearchType(event.target.value) })}
          >
            <option value="">{t("search.filters.anyType")}</option>
            {types.map((type) => (
              <option key={type} value={type}>
                {t(`search.type.${type}`)}
              </option>
            ))}
          </select>
        </label>
        <Check name="tarne" disabled={!point} checked={shown.delivers} onChange={(delivers) => update({ delivers })}>
          {t("search.filters.delivers")}
        </Check>
        <Check name="ise" checked={shown.selfPickup} onChange={(selfPickup) => update({ selfPickup })}>
          {t("search.filters.selfPickup")}
        </Check>
        <Check name="vaba" disabled={!shown.date} checked={shown.onlyFree} onChange={(onlyFree) => update({ onlyFree })}>
          {t("calendar.search.onlyFree")}
        </Check>
        {!point && <p className="text-sm text-muted">{t("search.filters.needsLocation")}</p>}
      </Panel>

      <Panel button={shown.sort === "best" ? t("search.sort.label") : t(`search.sort.by.${shown.sort}`)}>
        <fieldset className="flex flex-col">
          <legend className="text-sm font-semibold">{t("search.sort.label")}</legend>
          {(Object.keys(SORT_PARAMS) as SortOrder[]).map((sort) => (
            <label key={sort} className="flex min-h-11 items-center gap-3 has-disabled:opacity-60">
              <input
                type="radio"
                name="sort"
                className="size-5"
                value={SORT_PARAMS[sort] ?? ""}
                checked={shown.sort === sort}
                disabled={sort === "distance" && !point}
                onChange={() => update({ sort })}
              />
              {t(`search.sort.${sort}`)}
            </label>
          ))}
        </fieldset>
      </Panel>
    </form>
  );
}

/** A button that opens a panel below it. `name` closes the others; the browser does both without scripts. */
function Panel({ button, children }: { button: string; children: ReactNode }) {
  return (
    <details name="otsing" className="flex-1 sm:relative sm:flex-none">
      <summary
        className={buttonClass(
          "secondary",
          "w-full cursor-pointer list-none px-2! text-[15px] whitespace-nowrap sm:px-4! [&::-webkit-details-marker]:hidden",
        )}
      >
        {button}
      </summary>
      <div className="absolute inset-x-0 top-full z-30 mt-2 flex flex-col gap-3 rounded-xl border border-control bg-white p-4 shadow-lg sm:right-auto sm:w-80">
        {children}
        <button type="submit" className={buttonClass()}>
          {t("search.filters.apply")}
        </button>
      </div>
    </details>
  );
}

function Check({
  name,
  checked,
  disabled,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 has-disabled:opacity-60">
      <input
        type="checkbox"
        name={name}
        value="1"
        className="size-5"
        disabled={disabled}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  );
}

/**
 * A typed date passes through unfinished values such as the year 0002, so the field keeps its own
 * text and reports only an empty value or a date from `min` on.
 */
function DateInput({
  name,
  label,
  value,
  min,
  onChange,
}: {
  name: string;
  label: string;
  value?: LocalDate;
  min: LocalDate;
  onChange: (value: LocalDate | undefined) => void;
}) {
  const given: string = value ?? "";
  const [draft, setDraft] = useState({ given, text: given });
  // The URL changed, e.g. through the back button.
  if (draft.given !== given) setDraft({ given, text: given });

  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      {label}
      <input
        type="date"
        name={name}
        className={CONTROL}
        value={draft.text}
        min={min}
        onChange={(event) => {
          const text = event.target.value;
          setDraft({ given, text });
          if (!text) onChange(undefined);
          else if (text >= min) onChange(text as LocalDate);
        }}
      />
    </label>
  );
}
