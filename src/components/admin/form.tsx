"use client";

import { createContext, startTransition, useActionState, useContext, type FormEvent, type ReactNode } from "react";
import type { FieldErrors, FormState } from "@/lib/admin/forms";
import { t } from "@/lib/i18n";
import { BUTTON } from "./styles";

const ErrorsContext = createContext<FieldErrors>({});

export function AdminForm({
  action,
  version,
  buttons,
  children,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  /** When this changes the fields are rebuilt from their new default values. */
  version?: string;
  /** Replaces the save button. */
  buttons?: ReactNode;
  children: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, {});

  function submit(event: FormEvent<HTMLFormElement>) {
    // Sent by hand: React resets the fields after a form action, losing what was typed.
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => dispatch(data));
  }

  return (
    <ErrorsContext.Provider value={state.errors ?? {}}>
      <form key={version} action={dispatch} onSubmit={submit} className="flex flex-col gap-4">
        {children}
        {state.errors && !pending && (
          <p role="alert" className="text-sm text-red-600">
            {t("admin.fixErrors")} {state.errors.form}
          </p>
        )}
        {state.saved && !pending && (
          <p role="status" className="text-sm text-green-600">
            {t("admin.saved")}
          </p>
        )}
        {buttons ?? (
          <button type="submit" disabled={pending} className={BUTTON}>
            {t("admin.save")}
          </button>
        )}
      </form>
    </ErrorsContext.Provider>
  );
}

export function FieldError({ name }: { name: string }) {
  const error = useContext(ErrorsContext)[name];
  return error ? <span className="text-sm text-red-600">{error}</span> : null;
}

/** A labelled input with the message for its field. */
export function Field({
  name,
  label,
  className = "",
  children,
}: {
  name: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const invalid = Boolean(useContext(ErrorsContext)[name]);
  return (
    <label className={`group flex flex-col gap-1 text-sm ${className}`} data-invalid={invalid || undefined}>
      <span>{label}</span>
      {children}
      <FieldError name={name} />
    </label>
  );
}
