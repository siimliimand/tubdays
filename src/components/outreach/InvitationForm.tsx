"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { BUTTON, HINT, INPUT } from "@/components/admin/styles";
import type { FormState } from "@/lib/admin/forms";
import { t } from "@/lib/i18n";

/** The email as it will be sent; only the middle part can be edited. */
export function InvitationForm({
  action,
  companyId,
  greeting,
  personal,
  footer,
  confirmType,
  maxLength,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  companyId: string;
  greeting: string;
  personal: string;
  footer: string;
  /** The company's type is unknown: ask before sending. */
  confirmType: boolean;
  maxLength: number;
}) {
  const [state, dispatch, pending] = useActionState(action, {});

  function submit(event: FormEvent<HTMLFormElement>) {
    // Sent by hand: React resets the fields after a form action, losing what was typed.
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  return (
    <form action={dispatch} onSubmit={submit} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={companyId} />
      <p className="text-sm">{greeting}</p>
      <label className="flex flex-col gap-1 text-sm">
        <span className={HINT}>{t("outreach.admin.personal")}</span>
        <textarea name="personal" rows={7} required maxLength={maxLength} defaultValue={personal} className={INPUT} />
      </label>
      <p className="whitespace-pre-wrap break-words text-sm">{footer}</p>
      {confirmType && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="notSoleTrader" required />
          {t("outreach.admin.notSoleTrader")}
        </label>
      )}
      {state.errors && !pending && (
        <p role="alert" className="text-sm text-red-600">
          {state.errors.form}
        </p>
      )}
      <button type="submit" disabled={pending} className={BUTTON}>
        {t("outreach.admin.send")}
      </button>
    </form>
  );
}
