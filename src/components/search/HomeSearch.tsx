"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Illustration } from "@/components/illustration/Illustration";
import { buttonClass } from "@/components/ui/Button";
import { CONTROL } from "@/components/ui/Field";
import type { Drawing } from "@/lib/directory/illustration";
import { estonianDate } from "@/lib/directory/today";
import { t, type MessageKey } from "@/lib/i18n";
import { parseSearchParams, searchUrl } from "@/lib/search/params";
import { PATHS } from "@/lib/seo/url";
import { PlaceField, type PlaceFieldHandle } from "./PlaceField";

const KINDS: { value: string; label: MessageKey; drawing: Drawing }[] = [
  { value: "", label: "search.type.any", drawing: "saunaAndTub" },
  { value: "wood_tub", label: "search.type.short.wood_tub", drawing: "wood" },
  { value: "electric", label: "search.type.short.electric", drawing: "electric" },
  { value: "mobile_sauna", label: "search.type.short.mobile_sauna", drawing: "sauna" },
];

const never = () => () => {};

/**
 * The search of the home page. A plain form to `/otsi`, so dates and type work before the scripts have
 * loaded. The place has no name there on purpose: a typed street address must not end up in a URL.
 */
export function HomeSearch() {
  const router = useRouter();
  const place = useRef<PlaceFieldHandle>(null);
  const [from, setFrom] = useState("");
  // The page is prerendered, so only the browser knows today.
  const today = useSyncExternalStore(never, () => estonianDate() as string, () => undefined);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const settled = place.current!.settle();
    if (!settled) return;
    const fields = new FormData(event.currentTarget) as unknown as Iterable<[string, string]>;
    const query = parseSearchParams(new URLSearchParams([...fields]), estonianDate());
    router.push(searchUrl({ ...query, ...settled.place }));
  }

  return (
    <form role="search" action={PATHS.search} onSubmit={submit} className="flex flex-col gap-4">
      <PlaceField handle={place} onChoose={() => {}} />
      <div className="grid grid-cols-2 gap-3">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
          {t("estimate.calculator.from")}
          <input
            type="date"
            name="kuupaev"
            min={today}
            className={CONTROL}
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
          {t("estimate.calculator.to")}
          <input type="date" name="kuni" min={from || today} className={CONTROL} />
        </label>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">{t("search.type.heading")}</legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {KINDS.map(({ value, label, drawing }) => (
            <label
              key={value}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-line bg-white px-1 pt-2 pb-2.5 text-sm font-semibold has-checked:border-primary has-checked:bg-tint has-checked:ring-1 has-checked:ring-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
            >
              <Illustration drawing={drawing} className="h-14 w-auto" />
              <input
                type="radio"
                name="tyyp"
                value={value}
                defaultChecked={value === ""}
                className="size-4.5 focus-visible:outline-none"
              />
              {t(label)}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className={buttonClass("primary", "min-h-13 text-lg")}>
        {t("search.address.submit")}
      </button>
    </form>
  );
}
