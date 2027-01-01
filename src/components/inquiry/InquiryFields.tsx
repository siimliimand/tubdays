"use client";

import { CONTROL } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import Link from "next/link";
import {
  startTransition,
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { ProductType } from "@/lib/db/validation";
import { t, type MessageKey } from "@/lib/i18n";
import { sendInquiry } from "@/lib/inquiry/actions";
import {
  MAX_MESSAGE,
  MAX_NAME,
  MAX_PEOPLE,
  MAX_PHONE,
  MAX_PLACE,
  type InquiryField,
  type InquiryState,
} from "@/lib/inquiry/types";
import type { LocalDate } from "@/lib/pricing";

interface Props {
  slug: string;
  /** In Estonia, as `YYYY-MM-DD`. */
  today: LocalDate;
  hasPhone: boolean;
  productTypes: ProductType[];
  turnstile: ReactNode;
}

type State = InquiryState & { attempt: number };

async function send(previous: State, form: FormData): Promise<State> {
  const attempt = previous.attempt + 1;
  try {
    return { ...(await sendInquiry(previous, form)), attempt };
  } catch {
    // Offline, or the server failed: keep the form as it is.
    return { error: t("inquiry.error.failed"), attempt };
  }
}

export function InquiryFields({ slug, today, hasPhone, productTypes, turnstile }: Props) {
  const [state, dispatch, pending] = useActionState(send, { attempt: 0 });
  const [dateFrom, setDateFrom] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const errors = state.errors ?? {};

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);
  // The message replaces the form the customer was in, so it takes over the focus.
  const focus = useCallback((element: HTMLElement | null) => element?.focus(), []);

  if (state.result) {
    const failed = hasPhone ? "inquiry.failed" : "inquiry.failedNoPhone";
    const text: MessageKey = state.result === "failed" ? failed : `inquiry.${state.result}`;
    return (
      <p
        ref={focus}
        tabIndex={-1}
        role={state.result === "failed" ? "alert" : "status"}
        className="rounded-lg border border-line p-4"
      >
        {t(text)}
      </p>
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    // Sent by hand: React resets the fields after a form action, losing what was typed.
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  /** What an input needs to carry its error, which `Field` shows. */
  const invalid = (name: InquiryField) => ({
    name,
    id: `inquiry-${name}`,
    "aria-invalid": Boolean(errors[name]) || undefined,
    "aria-describedby": errors[name] ? `inquiry-${name}-error` : undefined,
  });
  const field = (name: InquiryField, label: MessageKey, input: ReactNode, className = "") => (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={`inquiry-${name}`} className="text-sm font-medium">
        {t(label)}
      </label>
      {input}
      <FieldError name={name} message={errors[name]} />
    </div>
  );

  return (
    <form ref={form} action={dispatch} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="slug" value={slug} />
      {field(
        "dateFrom",
        "inquiry.field.dateFrom",
        <input
          type="date"
          min={today}
          required
          className={CONTROL}
          onChange={(event) => setDateFrom(event.target.value)}
          {...invalid("dateFrom")}
        />,
      )}
      {field(
        "dateTo",
        "inquiry.field.dateTo",
        <input type="date" min={dateFrom || today} required className={CONTROL} {...invalid("dateTo")} />,
      )}
      {field(
        "place",
        "inquiry.field.place",
        <input type="text" maxLength={MAX_PLACE} required className={CONTROL} {...invalid("place")} />,
        "sm:col-span-2",
      )}
      {field(
        "productType",
        "inquiry.field.productType",
        <select className={CONTROL} defaultValue="" {...invalid("productType")}>
          <option value="">{t("inquiry.field.anyProduct")}</option>
          {productTypes.map((type) => (
            <option key={type} value={type}>
              {t(`directory.product.${type}`)}
            </option>
          ))}
        </select>,
      )}
      {field(
        "people",
        "inquiry.field.people",
        <input type="number" inputMode="numeric" min={1} max={MAX_PEOPLE} className={CONTROL} {...invalid("people")} />,
      )}
      {field(
        "message",
        "inquiry.field.message",
        <textarea rows={4} maxLength={MAX_MESSAGE} className={CONTROL} {...invalid("message")} />,
        "sm:col-span-2",
      )}
      {field(
        "name",
        "inquiry.field.name",
        <input type="text" autoComplete="name" maxLength={MAX_NAME} required className={CONTROL} {...invalid("name")} />,
        "sm:col-span-2",
      )}
      {field(
        "email",
        "inquiry.field.email",
        <input type="email" autoComplete="email" required className={CONTROL} {...invalid("email")} />,
      )}
      {field(
        "phone",
        "inquiry.field.phone",
        <input type="tel" autoComplete="tel" maxLength={MAX_PHONE} className={CONTROL} {...invalid("phone")} />,
      )}

      <div className="flex flex-col gap-1 sm:col-span-2">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" required className="mt-0.5 size-5 shrink-0" {...invalid("consent")} />
          <span>{t("inquiry.consent")}</span>
        </label>
        <Link href="/privaatsus" prefetch={false} className="ml-8 self-start text-sm underline">
          {t("inquiry.privacyLink")}
        </Link>
        <FieldError name="consent" message={errors.consent} />
      </div>

      {/* A new key after each attempt: a robot check token works only once. */}
      <div key={state.attempt} className="sm:col-span-2">
        {turnstile}
      </div>

      {!pending && (state.errors || state.error) && (
        <p role="alert" className="text-sm text-danger sm:col-span-2">
          {state.error ?? t("inquiry.error.fix")}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={buttonClass("primary", "justify-self-start")}
      >
        {t(pending ? "inquiry.sending" : "inquiry.submit")}
      </button>
    </form>
  );
}

function FieldError({ name, message }: { name: InquiryField; message?: string }) {
  if (!message) return null;
  return (
    <span id={`inquiry-${name}-error`} className="text-sm text-danger">
      {message}
    </span>
  );
}
