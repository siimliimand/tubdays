"use client";

import { useEffect, useRef, useState } from "react";
import { TYPING_PAUSE_MS } from "@/components/search/SearchBox";
import { message } from "@/lib/directory/format";
import { t, type MessageKey } from "@/lib/i18n";
import type { AddressSuggestion, CustomerPoint } from "@/lib/geo/types";
import { MIN_QUERY_LENGTH } from "@/lib/search/constants";
import { locationFromSuggestion } from "@/lib/search/params";

export interface Place {
  label?: string;
  point: CustomerPoint;
}

/** Chooses the delivery point through `/api/address`. Only its settlement and rounded point are kept. */
export function AddressField({ place, onChoose }: { place?: Place; onChoose: (place?: Place) => void }) {
  const [text, setText] = useState("");
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [problem, setProblem] = useState<MessageKey>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const request = useRef<AbortController>(undefined);

  function cancel() {
    clearTimeout(timer.current);
    request.current?.abort();
  }
  useEffect(() => cancel, []);

  async function lookUp(query: string) {
    const controller = new AbortController();
    request.current = controller;
    let found: AddressSuggestion[] = [];
    let failed: MessageKey | undefined;
    try {
      const response = await fetch(`/api/address?${new URLSearchParams({ q: query })}`, { signal: controller.signal });
      const body = (await response.json()) as { ok: boolean; suggestions?: AddressSuggestion[] };
      if (response.status === 429) failed = "search.address.rateLimited";
      else if (!body.ok) failed = "search.address.unavailable";
      else {
        found = body.suggestions ?? [];
        if (!found.length) failed = "search.address.none";
      }
    } catch {
      failed = "search.address.unavailable";
    }
    if (controller.signal.aborted) return;
    setSuggestions(found);
    setProblem(failed);
  }

  function type(value: string) {
    setText(value);
    cancel();
    setSuggestions([]);
    setProblem(undefined);
    // The old point no longer matches what is being typed.
    if (place) onChoose(undefined);
    const query = value.trim();
    if (query.length >= MIN_QUERY_LENGTH) timer.current = setTimeout(() => lookUp(query), TYPING_PAUSE_MS);
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1 text-sm">
        {t("search.address.label")}
        <input
          type="text"
          autoComplete="off"
          placeholder={t("search.address.placeholder")}
          className="min-w-0 rounded-md border border-zinc-300 bg-background px-3 py-2 dark:border-zinc-700"
          value={text}
          onChange={(event) => type(event.target.value)}
        />
      </label>
      {suggestions.length > 0 && (
        <ul
          aria-label={t("search.address.suggestions")}
          className="overflow-hidden rounded-md border border-zinc-300 dark:border-zinc-700"
        >
          {suggestions.map((suggestion, i) => (
            <li key={`${i}-${suggestion.label}`}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900"
                onClick={() => {
                  cancel();
                  setText(suggestion.label);
                  setSuggestions([]);
                  onChoose(locationFromSuggestion(suggestion));
                }}
              >
                {suggestion.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="text-sm text-zinc-600 empty:hidden dark:text-zinc-400">
        {problem
          ? t(problem)
          : place && !text && message("estimate.calculator.place", { place: place.label ?? t("search.location.unnamed") })}
      </p>
    </div>
  );
}
