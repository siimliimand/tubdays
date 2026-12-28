"use client";

/**
 * Picks the delivery address through `/api/address`. It keeps the whole address, which the server looks
 * up again, together with what was typed.
 */
import { useEffect, useRef, useState } from "react";
import { TYPING_PAUSE_MS } from "@/components/search/SearchBox";
import { MAX_ADDRESS } from "@/lib/booking/form";
import type { AddressSuggestion } from "@/lib/geo/types";
import { t, type MessageKey } from "@/lib/i18n";
import { MIN_QUERY_LENGTH } from "@/lib/search/constants";

export interface ChosenAddress {
  address: string;
  addressQuery: string;
}

export function AddressInput({
  onChoose,
  className,
  invalid,
}: {
  onChoose: (chosen: ChosenAddress) => void;
  className: string;
  invalid?: boolean;
}) {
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
    // The chosen address no longer matches what is being typed.
    onChoose({ address: "", addressQuery: "" });
    const query = value.trim();
    if (query.length >= MIN_QUERY_LENGTH) timer.current = setTimeout(() => lookUp(query), TYPING_PAUSE_MS);
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("booking.field.address")}
        <input
          type="text"
          autoComplete="off"
          maxLength={MAX_ADDRESS}
          placeholder={t("search.address.placeholder")}
          className={className}
          aria-invalid={invalid || undefined}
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
                  onChoose({ address: suggestion.label, addressQuery: text.trim() });
                  setText(suggestion.label);
                  setSuggestions([]);
                }}
              >
                {suggestion.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="text-sm text-zinc-600 empty:hidden dark:text-zinc-400">
        {problem && t(problem)}
      </p>
    </div>
  );
}
