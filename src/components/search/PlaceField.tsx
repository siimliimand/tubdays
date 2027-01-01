"use client";

import { useEffect, useId, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { CONTROL } from "@/components/ui/Field";
import type { AddressSuggestion } from "@/lib/geo/types";
import { t, type MessageKey } from "@/lib/i18n";
import { MIN_MANUAL_QUERY_LENGTH, MIN_QUERY_LENGTH } from "@/lib/search/constants";
import { isInEstonia, locationFromSuggestion, roundCoordinate } from "@/lib/search/params";
import { exactPlace, matchPlaces, type Place } from "@/lib/search/places";

/** In-ADS terms of use: look up only after a pause in typing. */
export const TYPING_PAUSE_MS = 500;
const TOWNS_SHOWN = 4;

/** What a form asks before it is sent. */
export interface PlaceFieldHandle {
  /**
   * The chosen place, or none for an empty field. `null` when the text is not a place yet: the field then
   * looks it up and asks the visitor to choose, so the form must wait.
   */
  settle(): { place?: Place } | null;
}

type Option = { device: true } | { device?: false; text: string; place: Place };

const nameOf = (place?: Place) => place && (place.label ?? t("search.location.unnamed"));

/**
 * One field for the place: the position of the device, towns and addresses in one list. Only the
 * settlement and the rounded point leave it, never the street.
 */
export function PlaceField({
  place,
  onChoose,
  handle,
}: {
  /** What the field starts with. */
  place?: Place;
  /** Nothing when the chosen place no longer matches the text. */
  onChoose: (place?: Place) => void;
  handle?: Ref<PlaceFieldHandle>;
}) {
  const id = useId();
  const [chosen, setChosen] = useState(place);
  const [text, setText] = useState(nameOf(place) ?? "");
  const [addresses, setAddresses] = useState<AddressSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState<MessageKey>();
  const [locating, setLocating] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const request = useRef<AbortController>(undefined);

  // With a place chosen the list starts over, as for an empty field.
  const query = chosen ? "" : text.trim();
  const options: Option[] = [
    ...(query ? [] : [{ device: true } as const]),
    ...matchPlaces(query, TOWNS_SHOWN).map((town) => ({ text: town.label!, place: town })),
    ...addresses.map((found) => ({ text: found.label, place: locationFromSuggestion(found) })),
  ];
  const shown = open && options.length > 0;

  /** Drops the scheduled and the running lookup, so that a late answer can't replace newer state. */
  function cancelLookup() {
    clearTimeout(timer.current);
    request.current?.abort();
  }
  useEffect(() => cancelLookup, []);

  function close() {
    setOpen(false);
    setActive(-1);
  }

  async function lookUp(wanted: string, manual: boolean) {
    cancelLookup();
    const controller = new AbortController();
    request.current = controller;
    const params = new URLSearchParams({ q: wanted, ...(manual && { manual: "1" }) });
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
    // A town in the list is an answer too, so a failed lookup is then not worth a message.
    if (problem && matchPlaces(wanted, 1).length > 0) problem = undefined;
    setAddresses(found);
    setOpen(true);
    setActive(-1);
    setMessage(problem ?? (manual ? "search.address.choose" : undefined));
  }

  function type(value: string) {
    setText(value);
    cancelLookup();
    setAddresses([]);
    setMessage(undefined);
    setOpen(true);
    setActive(-1);
    if (chosen) {
      setChosen(undefined);
      onChoose(undefined);
    }
    const wanted = value.trim();
    if (wanted.length >= MIN_QUERY_LENGTH) timer.current = setTimeout(() => lookUp(wanted, false), TYPING_PAUSE_MS);
  }

  function take(next: Place) {
    cancelLookup();
    setChosen(next);
    setText(nameOf(next)!);
    setAddresses([]);
    setMessage(undefined);
    close();
    onChoose(next);
  }

  /** Only ever called when chosen: the browser is not asked for the position before that. */
  function locate() {
    cancelLookup();
    close();
    setMessage(undefined);
    if (!navigator.geolocation) return setMessage("search.geolocation.failed");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const point = { lat: roundCoordinate(coords.latitude), lng: roundCoordinate(coords.longitude) };
        if (isInEstonia(point)) take({ point });
        else setMessage("search.geolocation.outside");
      },
      () => {
        setLocating(false);
        setMessage("search.geolocation.failed");
      },
      { timeout: 10_000, maximumAge: 60_000 },
    );
  }

  const pick = (option: Option) => (option.device ? locate() : take(option.place));

  function settle() {
    if (chosen) return { place: chosen };
    if (!query) return {};
    const town = exactPlace(query);
    if (town) {
      take(town);
      return { place: town };
    }
    if (query.length >= MIN_MANUAL_QUERY_LENGTH) lookUp(query, true);
    else {
      setOpen(true);
      setMessage(options.length > 0 ? "search.address.choose" : "search.address.none");
    }
    return null;
  }
  useImperativeHandle(handle, () => ({ settle }));

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      // Otherwise Enter sends the form, which asks `settle`.
      if (!shown || !options[active]) return;
      event.preventDefault();
      pick(options[active]);
    } else if (event.key === "Escape") {
      close();
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && options.length > 0) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setOpen(true);
      setActive((index) => {
        if (!shown || index < 0) return step > 0 ? 0 : options.length - 1;
        return (index + step + options.length) % options.length;
      });
    }
  }

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={`${id}-input`} className="text-sm font-semibold">
        {t("search.address.label")}
      </label>
      <input
        id={`${id}-input`}
        className={CONTROL}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-activedescendant={shown && active >= 0 ? `${id}-option-${active}` : undefined}
        aria-describedby={`${id}-status`}
        autoComplete="off"
        placeholder={t("search.address.placeholder")}
        value={text}
        onChange={(event) => type(event.target.value)}
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          event.target.select();
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onBlur={close}
      />
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label={t("search.address.suggestions")}
        hidden={!shown}
        className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-lg border border-control bg-white shadow-lg"
      >
        {options.map((option, index) => (
          <li
            key={index}
            id={`${id}-option-${index}`}
            role="option"
            aria-selected={index === active}
            className={`flex min-h-11 cursor-pointer items-center px-3 py-2 hover:bg-tint aria-selected:bg-tint ${option.device ? "font-semibold text-link" : ""}`}
            // Keeps the focus in the input, so the list is still there when the click lands.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => pick(option)}
          >
            {option.device ? t("search.geolocation.button") : option.text}
          </li>
        ))}
      </ul>
      <p id={`${id}-status`} role="status" className={locating || message ? "text-sm text-muted" : "sr-only"}>
        {locating
          ? t("search.geolocation.locating")
          : message
            ? t(message)
            : shown && `${t("search.address.count")} ${options.length}`}
      </p>
    </div>
  );
}
