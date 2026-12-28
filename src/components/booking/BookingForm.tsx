"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { previewBooking, sendBooking } from "@/lib/booking/actions";
import {
  MAX_NAME,
  MAX_NOTES,
  MAX_PHONE,
  type BookingField,
  type BookingState,
  type Preview,
  type Selection,
} from "@/lib/booking/form";
import type { CustomerChannel, Fulfilment, TermsSnapshot } from "@/lib/booking/types";
import { formatEuro, message } from "@/lib/directory/format";
import { t, type MessageKey } from "@/lib/i18n";
import type { Extra, LocalDate } from "@/lib/pricing/types";
import { AddressInput } from "./AddressInput";

const INPUT =
  "w-full min-h-11 rounded-md border border-zinc-300 bg-background px-3 py-2 aria-invalid:border-red-600 dark:border-zinc-700";

/** How long a change of the selection waits before its price is asked. */
const PRICE_PAUSE_MS = 300;

export interface BookingFormProps {
  slug: string;
  channel: CustomerChannel;
  today: LocalDate;
  company: {
    name: string;
    legalName: string | null;
    registryCode: string | null;
    phone: string | null;
    email: string | null;
  };
  products: { id: string; name: string }[];
  extras: Extra[];
  delivery: boolean;
  pickup: boolean;
  terms: TermsSnapshot;
  turnstile: ReactNode;
}

type State = BookingState & { attempt: number };

export function BookingForm(props: BookingFormProps) {
  const { slug, channel, company, products, extras, terms, turnstile } = props;
  const [selection, setSelection] = useState<Selection>({
    productId: products.length === 1 ? products[0].id : "",
    startDate: "",
    endDate: "",
    fulfilment: props.delivery ? "delivery" : "pickup",
    address: "",
    addressQuery: "",
    extras: [],
  });
  /** Chosen optional extras and their quantity. */
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [preview, setPreview] = useState<{ key: string; result: Preview }>();
  const [round, setRound] = useState(0);

  async function send(previous: State, form: FormData): Promise<State> {
    const attempt = previous.attempt + 1;
    try {
      const state = await sendBooking(slug, channel, previous, form);
      // The price is asked again: it may be why the request was refused.
      if (!state.result) setRound((value) => value + 1);
      return { ...state, attempt };
    } catch {
      // Offline, or the server failed: keep the form as it is.
      return { error: t("booking.error.failed"), attempt };
    }
  }
  const [state, dispatch, pending] = useActionState(send, { attempt: 0 });

  const request: Selection = {
    ...selection,
    extras: Object.entries(chosen)
      .filter(([, quantity]) => quantity > 0)
      .map(([id, quantity]) => `${id}:${quantity}`),
  };
  const complete = Boolean(
    request.productId &&
      request.startDate &&
      request.endDate &&
      (request.fulfilment === "pickup" || request.address),
  );
  const key = JSON.stringify([request, round]);

  useEffect(() => {
    if (!complete) return;
    let stale = false;
    const timer = setTimeout(async () => {
      let result: Preview;
      try {
        result = await previewBooking(slug, JSON.parse(key)[0] as Selection);
      } catch {
        result = { ok: false, message: t("booking.error.failed") };
      }
      if (!stale) setPreview({ key, result });
    }, PRICE_PAUSE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [slug, key, complete]);

  const price = complete && preview?.key === key ? preview.result : undefined;
  const errors = state.errors ?? {};

  if (state.result) {
    return (
      <p role="status" className="rounded-lg border border-zinc-300 p-4 dark:border-zinc-700">
        {t(state.result === "sent" ? "booking.sent" : "booking.suppressed")}
      </p>
    );
  }

  const set = (changes: Partial<Selection>) => setSelection((old) => ({ ...old, ...changes }));

  function submit(event: FormEvent<HTMLFormElement>) {
    // Sent by hand: React resets the fields after a form action, losing what was typed.
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  const invalid = (name: BookingField) => ({
    name,
    "aria-invalid": Boolean(errors[name]) || undefined,
  });
  const field = (name: BookingField, label: MessageKey, input: ReactNode, className = "") => (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t(label)}
        {input}
      </label>
      <FieldError message={errors[name]} />
    </div>
  );

  return (
    <form action={dispatch} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      {field(
        "productId",
        "booking.field.product",
        <select
          className={INPUT}
          value={selection.productId}
          onChange={(event) => set({ productId: event.target.value })}
          {...invalid("productId")}
        >
          {products.length > 1 && <option value="">{t("booking.field.choose")}</option>}
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>,
        "sm:col-span-2",
      )}
      {field(
        "startDate",
        "booking.field.startDate",
        <input
          type="date"
          min={props.today}
          required
          className={INPUT}
          value={selection.startDate}
          onChange={(event) => set({ startDate: event.target.value })}
          {...invalid("startDate")}
        />,
      )}
      {field(
        "endDate",
        "booking.field.endDate",
        <input
          type="date"
          min={selection.startDate || props.today}
          required
          className={INPUT}
          value={selection.endDate}
          onChange={(event) => set({ endDate: event.target.value })}
          {...invalid("endDate")}
        />,
      )}

      <fieldset className="flex flex-col gap-1 sm:col-span-2">
        <legend className="text-sm font-medium">{t("booking.field.fulfilment")}</legend>
        {(["delivery", "pickup"] as const satisfies readonly Fulfilment[])
          .filter((way) => props[way])
          .map((way) => (
            <label key={way} className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name="fulfilment"
                value={way}
                className="size-5"
                checked={selection.fulfilment === way}
                onChange={() => set({ fulfilment: way })}
              />
              {t(`booking.fulfilment.${way}`)}
            </label>
          ))}
        <FieldError message={errors.fulfilment} />
      </fieldset>
      {selection.fulfilment === "delivery" && (
        <div className="flex flex-col gap-1 sm:col-span-2">
          <AddressInput className={INPUT} invalid={Boolean(errors.address)} onChoose={set} />
          <input type="hidden" name="address" value={selection.address} />
          <input type="hidden" name="addressQuery" value={selection.addressQuery} />
          <FieldError message={errors.address} />
        </div>
      )}
      <p className="text-sm text-zinc-600 sm:col-span-2 dark:text-zinc-400">
        {message(selection.fulfilment === "delivery" ? "booking.times.delivery" : "booking.times.pickup", {
          from: terms.deliveryFrom,
          to: terms.deliveryTo,
          by: terms.pickupBy,
        })}
      </p>

      {extras.length > 0 && (
        <fieldset className="flex flex-col gap-1 sm:col-span-2">
          <legend className="text-sm font-medium">{t("booking.field.extras")}</legend>
          {extras.map((extra) => {
            const label = `${extra.name} – ${message(`booking.extra.${extra.priceType}`, { price: formatEuro(extra.price) })}`;
            if (extra.mandatory) {
              return (
                <p key={extra.id} className="text-sm">
                  {label} ({t("booking.extra.mandatory")})
                </p>
              );
            }
            const choose = (quantity: number) => setChosen((old) => ({ ...old, [extra.id]: quantity }));
            return (
              <label key={extra.id} className="flex min-h-11 items-center gap-3">
                {extra.priceType === "per_unit" ? (
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={1000}
                    className="min-h-11 w-20 rounded-md border border-zinc-300 bg-background px-3 py-2 dark:border-zinc-700"
                    value={chosen[extra.id] || ""}
                    onChange={(event) => choose(Math.min(1000, Math.max(0, Math.floor(Number(event.target.value)))))}
                  />
                ) : (
                  <input
                    type="checkbox"
                    className="size-5"
                    checked={Boolean(chosen[extra.id])}
                    onChange={(event) => choose(event.target.checked ? 1 : 0)}
                  />
                )}
                {label}
              </label>
            );
          })}
          {request.extras.map((value) => (
            <input key={value} type="hidden" name="extra" value={value} />
          ))}
          <FieldError message={errors.extra} />
        </fieldset>
      )}

      <div aria-live="polite" className="sm:col-span-2">
        {!complete ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("booking.price.incomplete")}</p>
        ) : !price ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("booking.price.loading")}</p>
        ) : !price.ok ? (
          <p className="text-sm text-red-600">{price.message}</p>
        ) : (
          <table className="w-full text-sm">
            <caption className="text-left font-medium">{t("booking.price.heading")}</caption>
            <tbody>
              {price.lines.map((line, i) => (
                <tr key={i}>
                  <th scope="row" className="py-1 text-left font-normal">
                    {line.label}
                  </th>
                  <td className="py-1 text-right">{formatEuro(line.total)}</td>
                </tr>
              ))}
              <tr className="border-t border-zinc-300 font-semibold dark:border-zinc-700">
                <th scope="row" className="py-1 text-left">
                  {t("booking.price.total")}
                </th>
                <td className="py-1 text-right">{formatEuro(price.total)}</td>
              </tr>
            </tbody>
          </table>
        )}
        {price?.ok && <input type="hidden" name="total" value={price.total} />}
      </div>

      {field(
        "name",
        "booking.field.name",
        <input type="text" autoComplete="name" maxLength={MAX_NAME} required className={INPUT} {...invalid("name")} />,
        "sm:col-span-2",
      )}
      {field(
        "email",
        "booking.field.email",
        <input type="email" autoComplete="email" required className={INPUT} {...invalid("email")} />,
      )}
      {field(
        "phone",
        "booking.field.phone",
        <input type="tel" autoComplete="tel" maxLength={MAX_PHONE} required className={INPUT} {...invalid("phone")} />,
      )}
      {field(
        "notes",
        "booking.field.notes",
        <textarea rows={3} maxLength={MAX_NOTES} className={INPUT} {...invalid("notes")} />,
        "sm:col-span-2",
      )}

      <div className="flex flex-col gap-3 rounded-lg border border-zinc-300 p-4 text-sm sm:col-span-2 dark:border-zinc-700">
        <p>
          {t("booking.provider")}: {company.legalName ?? company.name}
          {company.registryCode && `, ${message("booking.registryCode", { code: company.registryCode })}`}
          {company.phone && `, ${company.phone}`}
          {company.email && `, ${company.email}`}
        </p>
        <h3 className="font-semibold">{t("booking.rentalTerms")}</h3>
        <p className="whitespace-pre-line">{terms.rentalTerms}</p>
        <h3 className="font-semibold">{t("booking.cancellationPolicy")}</h3>
        <p className="whitespace-pre-line">{terms.cancellationPolicy}</p>
        <p>{t("booking.contract")}</p>
      </div>

      <div className="flex flex-col gap-1 sm:col-span-2">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" required className="mt-0.5 size-5 shrink-0" {...invalid("accept")} />
          <span>{t("booking.accept")}</span>
        </label>
        {/* A new tab: this form may be framed on another site. */}
        <a href="/privaatsus" target="_blank" rel="noopener" className="ml-8 self-start text-sm underline">
          {t("booking.privacyLink")}
        </a>
        <FieldError message={errors.accept} />
      </div>

      {/* A new key after each attempt: a robot check token works only once. */}
      <div key={state.attempt} className="sm:col-span-2">
        {turnstile}
      </div>

      {!pending && (state.errors || state.error) && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-2">
          {state.error ?? t("booking.error.fix")}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !price?.ok}
        className="min-h-11 justify-self-start rounded-md bg-foreground px-5 py-2 font-medium text-background disabled:opacity-50"
      >
        {t(pending ? "booking.sending" : "booking.submit")}
      </button>
    </form>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? <span className="text-sm text-red-600">{message}</span> : null;
}
