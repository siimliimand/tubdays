"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { QuoteBody } from "@/app/api/companies/[slug]/quote/handler";
import { formatEuro, message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import type { Extra } from "@/lib/pricing/types";
import { parseSearchParams } from "@/lib/search/params";
import { AddressField, type Place } from "./AddressField";

const FIELD = "min-w-0 rounded-md border border-zinc-300 bg-background px-3 py-2 dark:border-zinc-700";

export function Calculator({
  slug,
  today,
  selfPickup,
  extras,
}: {
  slug: string;
  today: string;
  selfPickup: boolean;
  extras: readonly Extra[];
}) {
  const params = useSearchParams();
  // Read once: what the visitor came with from a search.
  const [initial] = useState(() => parseSearchParams(new URLSearchParams(params.toString())));
  const startDate = initial.date && initial.date >= today ? initial.date : "";

  const [from, setFrom] = useState<string>(startDate);
  const [to, setTo] = useState<string>((startDate && initial.until) || startDate);
  const [mode, setMode] = useState(
    selfPickup && (initial.selfPickup || !initial.point) ? "pickup" : "delivery",
  );
  const [place, setPlace] = useState<Place | undefined>(
    initial.point && { label: initial.label, point: initial.point },
  );
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuoteBody>();
  const request = useRef<AbortController>(undefined);

  /** A price on screen always matches the fields: any change drops it. */
  function changed<T>(set: (value: T) => void) {
    return (value: T) => {
      request.current?.abort();
      setResult(undefined);
      set(value);
    };
  }

  async function calculate() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const query = new URLSearchParams({ from, to: to || from, mode });
    if (mode === "delivery" && place) {
      query.set("lat", String(place.point.lat));
      query.set("lng", String(place.point.lng));
      if (place.point.countyCode) query.set("mk", place.point.countyCode);
    }
    for (const [id, quantity] of Object.entries(chosen)) if (quantity > 0) query.append("extra", `${id}:${quantity}`);
    let body: QuoteBody;
    try {
      const response = await fetch(`/api/companies/${encodeURIComponent(slug)}/quote?${query}`, {
        signal: controller.signal,
      });
      body = (await response.json()) as QuoteBody;
    } catch {
      body = { ok: false, message: t("estimate.error.failed") };
    }
    if (!controller.signal.aborted) setResult(body);
  }

  // A visitor who already chose dates sees the price at once.
  const prefilled = useRef(Boolean(startDate));
  useEffect(() => {
    if (prefilled.current) calculate();
    prefilled.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on arrival
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    calculate();
  }

  const optional = extras.filter((extra) => !extra.mandatory);
  const setQuantity = changed((next: Record<string, number>) => setChosen(next));

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <h3 className="text-lg font-semibold">{t("estimate.calculator.heading")}</h3>
      <form className="flex flex-col gap-3" onSubmit={submit}>
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {t("estimate.calculator.from")}
            <input
              type="date"
              required
              min={today}
              className={FIELD}
              value={from}
              onChange={(event) => changed(setFrom)(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("estimate.calculator.to")}
            <input
              type="date"
              min={from || today}
              className={FIELD}
              value={to}
              onChange={(event) => changed(setTo)(event.target.value)}
            />
          </label>
        </div>

        {selfPickup && (
          <fieldset className="flex flex-wrap gap-4 text-sm">
            <legend className="sr-only">{t("estimate.calculator.mode")}</legend>
            {(["delivery", "pickup"] as const).map((value) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="mode" checked={mode === value} onChange={() => changed(setMode)(value)} />
                {t(`estimate.calculator.${value}`)}
              </label>
            ))}
          </fieldset>
        )}
        {mode === "delivery" && <AddressField place={place} onChoose={changed(setPlace)} />}

        {optional.map((extra) => (
          <label key={extra.id} className="flex items-center gap-2 text-sm">
            {extra.priceType === "per_unit" ? (
              <input
                type="number"
                min={0}
                max={1000}
                className={`${FIELD} w-20`}
                value={chosen[extra.id] ?? 0}
                onChange={(event) => setQuantity({ ...chosen, [extra.id]: Math.trunc(Number(event.target.value)) })}
              />
            ) : (
              <input
                type="checkbox"
                checked={Boolean(chosen[extra.id])}
                onChange={(event) => setQuantity({ ...chosen, [extra.id]: event.target.checked ? 1 : 0 })}
              />
            )}
            {extra.name} ({formatEuro(extra.price)} {t(`estimate.extras.${extra.priceType}`)})
          </label>
        ))}

        <button type="submit" className="self-start rounded-md bg-foreground px-4 py-2 font-medium text-background">
          {t("estimate.calculator.submit")}
        </button>
      </form>

      <div role="status" className="flex flex-col gap-3">
        {result && !result.ok && <p className="text-red-600">{result.message}</p>}
        {result?.ok &&
          result.products.map((product, i) => (
            <div key={i} className="flex flex-col gap-1">
              <p className="font-medium">{product.name}</p>
              {product.lines ? (
                <>
                  <ul className="text-sm">
                    {product.lines.map((line, j) => (
                      <li key={j} className="flex justify-between gap-4">
                        <span>{line.label}</span>
                        <span>{formatEuro(line.total)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-lg font-semibold">
                    {message("estimate.total", { price: formatEuro(product.total!) })}
                  </p>
                </>
              ) : (
                <>
                  <p>{message("directory.price.from", { price: formatEuro(product.from) })}</p>
                  <p className="text-sm">{product.reason}</p>
                </>
              )}
            </div>
          ))}
        {result?.ok && result.products.some((product) => product.lines) && (
          <p className="text-xs text-zinc-500">
            {result.distanceKm !== undefined && `${t("search.distanceNote")} `}
            {t("estimate.note")}
          </p>
        )}
      </div>
    </div>
  );
}
