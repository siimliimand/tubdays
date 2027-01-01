/** The public claim and login forms. */
"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { CONTROL } from "@/components/ui/Field";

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
                <textarea name={name} rows={3} className={CONTROL} defaultValue={value} {...props} />
              ) : (
                <input type={type} name={name} className={CONTROL} defaultValue={value} {...props} />
              )}
            </label>
            {error && <span className="text-sm text-danger">{error}</span>}
          </div>
        );
      })}
      {robotCheck && <div key={answered.round}>{robotCheck}</div>}
      {state.error && !pending && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.notice && !pending && (
        <p role="status" className="text-sm text-free-ink">
          {state.notice}
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {submit}
      </Button>
    </form>
  );
}
