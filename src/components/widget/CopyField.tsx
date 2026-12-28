"use client";

import { useRef, useState } from "react";
import { BUTTON, INPUT, SUBHEADING } from "@/components/admin/styles";
import { t } from "@/lib/i18n";

/** A read-only snippet with a button that copies it. */
export function CopyField({ label, value, hint }: { label: string; value: string; hint: string }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // No clipboard: the text is left selected for copying by hand.
      field.current?.select();
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className={SUBHEADING}>{label}</h2>
      <p className="text-sm">{hint}</p>
      <textarea
        ref={field}
        readOnly
        rows={3}
        value={value}
        aria-label={label}
        onFocus={(event) => event.target.select()}
        className={`${INPUT} font-mono text-sm`}
      />
      <button type="button" onClick={copy} className={BUTTON}>
        <span aria-live="polite">{t(copied ? "widget.share.copied" : "widget.share.copy")}</span>
      </button>
    </section>
  );
}
