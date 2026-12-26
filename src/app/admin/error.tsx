"use client";

import { BUTTON } from "@/components/admin/styles";
import { t } from "@/lib/i18n";

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-3">
      <p>{t("admin.failed")}</p>
      <button type="button" onClick={reset} className={BUTTON}>
        {t("admin.retry")}
      </button>
    </div>
  );
}
