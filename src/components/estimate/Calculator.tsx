"use client";

import { useShowRental, type Rental } from "@/components/company/Rental";
import { PlaceField, type PlaceFieldHandle } from "@/components/search/PlaceField";
import { buttonClass } from "@/components/ui/Button";
import { CONTROL } from "@/components/ui/Field";
import { PriceLines } from "@/components/ui/PriceLines";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { QuoteBody } from "@/app/api/companies/[slug]/quote/handler";
import { formatEuro, message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import type { Extra } from "@/lib/pricing/types";
import { isOfType } from "@/lib/search/constants";
import { parseSearchParams } from "@/lib/search/params";
import type { Place } from "@/lib/search/places";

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
  const [mode, setMode] = useState<Rental["mode"]>(
    // Dates without a place can only be priced for pickup, as on the card that led here.
    selfPickup && (initial.selfPickup || (initial.date && !initial.point)) ? "pickup" : "delivery",
  );
  const [place, setPlace] = useState<Place | undefined>(
    initial.point && { label: initial.label, point: initial.point },
  );
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuoteBody>();
  const request = useRef<AbortController>(undefined);
  const field = useRef<PlaceFieldHandle>(null);

  const show = useShowRental();
  useEffect(() => {
    // The cheapest of what the visitor searched for, as on the card that led here.
    const priced = result?.ok ? result.products.filter((product) => product.total !== undefined) : [];
    const asked = priced.filter((product) => isOfType(product.type, initial.type));
    const best = (asked.length ? asked : priced).sort((a, b) => a.total! - b.total!)[0];
    show(from ? { from, to: to > from ? to : from, mode, total: best?.total } : undefined);
  }, [show, initial.type, from, to, mode, result]);

  /** A price on screen always matches the fields: any change drops it. */
  function changed<T>(set: (value: T) => void) {
    return (value: T) => {
      request.current?.abort();
      setResult(undefined);
      set(value);
    };
  }

  async function calculate(where = place) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const query = new URLSearchParams({ from, to: to || from, mode });
    if (mode === "delivery" && where) {
      query.set("lat", String(where.point.lat));
      query.set("lng", String(where.point.lng));
      if (where.point.countyCode) query.set("mk", where.point.countyCode);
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
    const settled = mode === "delivery" ? field.current!.settle() : {};
    if (settled) calculate(settled.place);
  }

  const optional = extras.filter((extra) => !extra.mandatory);
  const setQuantity = changed((next: Record<string, number>) => setChosen(next));

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-line p-4">
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
            {t("estimate.calculator.from")}
            <input
              type="date"
              required
              min={today}
              className={CONTROL}
              value={from}
              onChange={(event) => changed(setFrom)(event.target.value)}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
            {t("estimate.calculator.to")}
            <input
              type="date"
              min={from || today}
              className={CONTROL}
              value={to}
              onChange={(event) => changed(setTo)(event.target.value)}
            />
          </label>
        </div>

        {selfPickup && (
          <fieldset className="flex flex-wrap gap-x-6">
            <legend className="sr-only">{t("estimate.calculator.mode")}</legend>
            {(["delivery", "pickup"] as const).map((value) => (
              <label key={value} className="flex min-h-11 items-center gap-3">
                <input
                  type="radio"
                  name="mode"
                  className="size-5"
                  checked={mode === value}
                  onChange={() => changed(setMode)(value)}
                />
                {t(`estimate.calculator.${value}`)}
              </label>
            ))}
          </fieldset>
        )}
        {mode === "delivery" && <PlaceField handle={field} place={place} onChoose={changed(setPlace)} />}

        {optional.length > 0 && (
          <div>
            {optional.map((extra) => (
              <label key={extra.id} className="flex min-h-11 items-center gap-3">
                {extra.priceType === "per_unit" ? (
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    className={`${CONTROL} w-20!`}
                    value={chosen[extra.id] ?? 0}
                    onChange={(event) => setQuantity({ ...chosen, [extra.id]: Math.trunc(Number(event.target.value)) })}
                  />
                ) : (
                  <input
                    type="checkbox"
                    className="size-5"
                    checked={Boolean(chosen[extra.id])}
                    onChange={(event) => setQuantity({ ...chosen, [extra.id]: event.target.checked ? 1 : 0 })}
                  />
                )}
                {extra.name} ({formatEuro(extra.price)} {t(`estimate.extras.${extra.priceType}`)})
              </label>
            ))}
          </div>
        )}

        <button type="submit" className={buttonClass("secondary")}>
          {t("estimate.calculator.submit")}
        </button>
      </form>

      <div role="status" className="flex flex-col gap-4 empty:hidden">
        {result && !result.ok && <p className="text-danger">{result.message}</p>}
        {result?.ok &&
          result.products.map((product, i) =>
            product.lines ? (
              <PriceLines
                key={i}
                caption={product.name}
                lines={product.lines}
                totalLabel={t("estimate.calculator.total")}
                total={product.total!}
              />
            ) : (
              <div key={i}>
                <p className="font-semibold">{product.name}</p>
                <p>{message("directory.price.from", { price: formatEuro(product.from) })}</p>
                <p className="text-sm text-muted">{product.reason}</p>
              </div>
            ),
          )}
        {result?.ok && result.products.some((product) => product.lines) && (
          <p className="text-sm text-muted">
            {result.distanceKm !== undefined && `${t("search.distanceNote")} `}
            {t("estimate.note")}
          </p>
        )}
      </div>
    </div>
  );
}
