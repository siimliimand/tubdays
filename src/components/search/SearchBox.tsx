"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { PLACES } from "@/data/places-ee";
import type { AddressSuggestion, CustomerPoint } from "@/lib/geo/types";
import { t, type MessageKey } from "@/lib/i18n";
import { MIN_MANUAL_QUERY_LENGTH, MIN_QUERY_LENGTH } from "@/lib/search/constants";
import {
  EMPTY_QUERY,
  isInEstonia,
  locationFromSuggestion,
  parseSearchParams,
  roundCoordinate,
  searchUrl,
} from "@/lib/search/params";
import { PATHS } from "@/lib/seo/url";

/** In-ADS terms of use: look up only after a pause in typing. */
export const TYPING_PAUSE_MS = 500;

const TOWNS = PLACES.filter((place) => place.type === "town").sort((a, b) => a.name.localeCompare(b.name, "et"));

const FIELD = "min-w-0 rounded-md border border-zinc-300 bg-background px-3 py-2 dark:border-zinc-700";
const BUTTON = "rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60";

/**
 * Chooses a location by address, town or device position and opens `/otsi` for it.
 * `initialPlace` pre-fills the address field.
 */
export function SearchBox({ initialPlace = "" }: { initialPlace?: string }) {
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState(initialPlace);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState<MessageKey>();
  const [town, setTown] = useState("");
  const [locating, setLocating] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const request = useRef<AbortController>(undefined);

  /** Drops the scheduled and the running lookup, so that a late answer can't replace newer state. */
  function cancelLookup() {
    clearTimeout(timer.current);
    request.current?.abort();
  }
  useEffect(() => cancelLookup, []);

  function clearSuggestions() {
    setSuggestions([]);
    setOpen(false);
    setActive(-1);
    setMessage(undefined);
  }

  async function lookUp(query: string, manual: boolean) {
    cancelLookup();
    const controller = new AbortController();
    request.current = controller;
    const params = new URLSearchParams({ q: query, ...(manual && { manual: "1" }) });
    let found: AddressSuggestion[] = [];
    let problem: MessageKey | undefined;
    try {
      const response = await fetch(`/api/address?${params}`, { signal: controller.signal });
      const body = (await response.json()) as { ok: boolean; suggestions?: AddressSuggestion[] };
      if (response.status === 429) problem = "search.address.rateLimited";
      else if (!body.ok) problem = "search.address.unavailable";
      else {
        found = body.suggestions ?? [];
        if (found.length === 0) problem = "search.address.none";
      }
    } catch {
      problem = "search.address.unavailable";
    }
    if (controller.signal.aborted) return;
    setSuggestions(found);
    setOpen(found.length > 0);
    setActive(-1);
    setMessage(problem);
  }

  function type(value: string) {
    setText(value);
    cancelLookup();
    clearSuggestions();
    const query = value.trim();
    if (query.length >= MIN_QUERY_LENGTH) timer.current = setTimeout(() => lookUp(query, false), TYPING_PAUSE_MS);
  }

  /** Opens the results for a location, keeping the filters when already on the results page. */
  function show(label: string | undefined, point: CustomerPoint) {
    cancelLookup();
    clearSuggestions();
    const current =
      window.location.pathname === PATHS.search
        ? parseSearchParams(new URLSearchParams(window.location.search))
        : EMPTY_QUERY;
    router.push(searchUrl({ ...current, label, point }));
  }

  function choose(suggestion: AddressSuggestion) {
    const { label, point } = locationFromSuggestion(suggestion);
    setText(label ?? "");
    show(label, point);
  }

  /** Enter or the button: take the highlighted suggestion, otherwise look up right away. */
  function submit() {
    if (open && suggestions[active]) return choose(suggestions[active]);
    const query = text.trim();
    if (query.length >= MIN_MANUAL_QUERY_LENGTH) lookUp(query, true);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && suggestions.length > 0) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const last = suggestions.length - 1;
      setOpen(true);
      setActive((index) => {
        if (!open || index < 0) return step > 0 ? 0 : last;
        return (index + step + suggestions.length) % suggestions.length;
      });
    }
  }

  function chooseTown(event: FormEvent) {
    event.preventDefault();
    const place = TOWNS.find((candidate) => candidate.slug === town);
    if (!place) return;
    setText(place.name);
    const { lat, lng, countyCode } = place;
    show(place.name, { lat: roundCoordinate(lat), lng: roundCoordinate(lng), countyCode });
  }

  /** Only ever called from the button: the browser is not asked for the position before that. */
  function locate() {
    cancelLookup();
    clearSuggestions();
    if (!navigator.geolocation) return setMessage("search.geolocation.failed");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const point = { lat: roundCoordinate(coords.latitude), lng: roundCoordinate(coords.longitude) };
        if (!isInEstonia(point)) return setMessage("search.geolocation.outside");
        setText("");
        show(undefined, point);
      },
      () => {
        setLocating(false);
        setMessage("search.geolocation.failed");
      },
      { timeout: 10_000, maximumAge: 60_000 },
    );
  }

  return (
    <div className="flex w-full flex-col gap-3 text-left">
      <form
        role="search"
        className="flex flex-col gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label htmlFor={`${id}-address`} className="text-sm font-medium">
          {t("search.address.label")}
        </label>
        <div className="relative flex gap-2">
          <input
            id={`${id}-address`}
            className={`${FIELD} flex-1`}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-activedescendant={open && active >= 0 ? `${id}-option-${active}` : undefined}
            autoComplete="off"
            placeholder={t("search.address.placeholder")}
            value={text}
            onChange={(event) => type(event.target.value)}
            onKeyDown={onKeyDown}
            onBlur={() => setOpen(false)}
          />
          <button type="submit" className={BUTTON}>
            {t("search.address.submit")}
          </button>
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label={t("search.address.suggestions")}
            hidden={!open}
            // Above the map, whose controls use z-indexes up to 1000.
            className="absolute inset-x-0 top-full z-[1100] mt-1 overflow-hidden rounded-md border border-zinc-300 bg-background shadow-lg dark:border-zinc-700"
          >
            {suggestions.map((suggestion, index) => (
              <li
                key={`${index}-${suggestion.label}`}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === active}
                className="cursor-pointer px-3 py-2 hover:bg-zinc-100 aria-selected:bg-zinc-200 dark:hover:bg-zinc-900 dark:aria-selected:bg-zinc-800"
                // Keeps the focus in the input, so the list is still there when the click lands.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(suggestion)}
              >
                {suggestion.label}
              </li>
            ))}
          </ul>
        </div>
      </form>

      <p role="status" className="text-sm text-zinc-600 empty:hidden dark:text-zinc-400">
        {message ? t(message) : open && <span className="sr-only">{`${t("search.address.count")} ${suggestions.length}`}</span>}
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <form className="flex items-end gap-2" onSubmit={chooseTown}>
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t("search.town.label")}
            <select className={`${FIELD} text-base font-normal`} value={town} onChange={(event) => setTown(event.target.value)}>
              <option value="">{t("search.town.placeholder")}</option>
              {TOWNS.map((place) => (
                <option key={place.slug} value={place.slug}>
                  {place.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={BUTTON} disabled={!town}>
            {t("search.town.submit")}
          </button>
        </form>
        <button
          type="button"
          className="rounded-md border border-zinc-300 px-4 py-2 disabled:opacity-60 dark:border-zinc-700"
          disabled={locating}
          onClick={locate}
        >
          {t(locating ? "search.geolocation.locating" : "search.geolocation.button")}
        </button>
      </div>
    </div>
  );
}
