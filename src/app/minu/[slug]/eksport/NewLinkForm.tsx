"use client";

import { useActionState } from "react";
import { BUTTON, HINT, INPUT } from "@/components/admin/styles";
import { t } from "@/lib/i18n";
import { createLink, type LinkState } from "./actions";

/** Makes a link for one scope and shows it, which only this once is possible. */
export function NewLinkForm({ slug, unitId, replaces }: { slug: string; unitId: string | null; replaces: boolean }) {
  const [state, action, pending] = useActionState<LinkState, FormData>(createLink, {});

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="unit" value={unitId ?? ""} />
      {state.url && (
        <div role="status" className="flex flex-col gap-1">
          <label className="flex flex-col gap-1 text-sm">
            {t("export.new.label")}
            <input
              type="text"
              readOnly
              value={state.url}
              onFocus={(event) => event.currentTarget.select()}
              className={`${INPUT} w-full font-mono`}
            />
          </label>
          <p className={HINT}>{t("export.new.once")}</p>
        </div>
      )}
      {state.errors && (
        <p role="alert" className="text-sm text-red-600">
          {state.errors.form}
        </p>
      )}
      <button type="submit" disabled={pending} className={BUTTON}>
        {t(replaces ? "export.replace" : "export.create")}
      </button>
      {replaces && <p className={HINT}>{t("export.replace.hint")}</p>}
    </form>
  );
}
