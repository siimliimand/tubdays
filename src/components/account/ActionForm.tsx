/** The public claim and login forms. */
"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";

export interface ActionState {
  /** A message about the submission as a whole. */
  error?: string;
  /** By field name. */
  errors?: Record<string, string>;
  notice?: string;
}

export interface FieldSpec {
  name: string;
  label: ReactNode;
  type?: "text" | "email" | "tel" | "checkbox" | "textarea" | "hidden";
  value?: string;
  autoComplete?: string;
  inputMode?: "numeric";
  maxLength?: number;
}

const INPUT = "w-full rounded border border-zinc-300 bg-background px-2 py-2 dark:border-zinc-700";

export function ActionForm({
  action,
  fields,
  submit,
  robotCheck,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  fields: FieldSpec[];
  submit: string;
  /** `<Turnstile />`, rendered by the server. */
  robotCheck?: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  // A Turnstile token works once, so each answer gets a fresh widget.
  const [answered, setAnswered] = useState({ state, round: 0 });
  if (answered.state !== state) setAnswered({ state, round: answered.round + 1 });

  function send(event: FormEvent<HTMLFormElement>) {
    // Sent by hand: React resets the fields after a form action, losing what was typed.
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  return (
    <form action={dispatch} onSubmit={send} className="flex flex-col gap-3">
      {fields.map(({ name, label, type = "text", value, ...props }) => {
        if (type === "hidden") return <input key={name} type="hidden" name={name} value={value} />;
        const error = state.errors?.[name];
        return (
          <div key={name} className="flex flex-col gap-1">
            <label className={type === "checkbox" ? "flex items-center gap-2" : "flex flex-col gap-1"}>
              {type === "checkbox" ? <input type="checkbox" name={name} /> : <span>{label}</span>}
              {type === "checkbox" ? (
                <span>{label}</span>
              ) : type === "textarea" ? (
                <textarea name={name} rows={3} className={INPUT} defaultValue={value} {...props} />
              ) : (
                <input type={type} name={name} className={INPUT} defaultValue={value} {...props} />
              )}
            </label>
            {error && <span className="text-sm text-red-600">{error}</span>}
          </div>
        );
      })}
      {robotCheck && <div key={answered.round}>{robotCheck}</div>}
      {state.error && !pending && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      {state.notice && !pending && (
        <p role="status" className="text-sm text-green-600">
          {state.notice}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
      >
        {submit}
      </button>
    </form>
  );
}
