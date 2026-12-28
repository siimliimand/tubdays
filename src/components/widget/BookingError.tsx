"use client";

import { BUTTON } from "@/components/admin/styles";
import { t } from "@/lib/i18n";

/** The error boundary of the booking pages. It links nowhere. */
export function BookingError({ reset }: { reset: () => void }) {
  return (
    <main role="alert" className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 py-6">
      <p>{t("widget.failed")}</p>
      <button type="button" onClick={reset} className={BUTTON}>
        {t("widget.retry")}
      </button>
    </main>
  );
}
