"use client";

import { useCallback, useState } from "react";
import { t } from "@/lib/i18n";
import { goPath, TARGETS } from "@/lib/referral/destination";
import { cleanFrom } from "@/lib/referral/from";
import type { ContactActionsProps, TrackViewProps } from "./types";

const ACTION =
  "inline-flex min-h-11 items-center rounded-md border border-zinc-300 px-4 py-2 font-medium hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900";

export function ContactActions({ slug, from, contacts, newTab }: ContactActionsProps) {
  if (!Object.values(contacts).some(Boolean)) return null;
  const page = cleanFrom(from);

  return (
    <ul className="flex flex-wrap items-start gap-2">
      {contacts.phone && (
        <li>
          {/* Keyed, so that one company's number is never shown for another. */}
          <PhoneReveal key={slug} slug={slug} from={page} />
        </li>
      )}
      {TARGETS.filter((to) => contacts[to]).map((to) => (
        <li key={to}>
          {/* A plain link: `next/link` would prefetch it and count a click nobody made. */}
          <a href={goPath(slug, to, page)} rel="nofollow" target={newTab ? "_blank" : undefined} className={ACTION}>
            {t(`contact.${to}`)}
          </a>
        </li>
      ))}
    </ul>
  );
}

type Phone = { state: "hidden" | "loading" | "failed" } | { state: "shown"; number: string };

function PhoneReveal({ slug, from }: TrackViewProps) {
  const [phone, setPhone] = useState<Phone>({ state: "hidden" });
  // The link replaces the button the visitor was on, so it takes over the focus.
  const focus = useCallback((link: HTMLAnchorElement | null) => link?.focus(), []);

  async function reveal() {
    setPhone({ state: "loading" });
    try {
      const response = await fetch(`/api/companies/${encodeURIComponent(slug)}/phone`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from }),
      });
      const body = (await response.json()) as { phone?: unknown };
      if (!response.ok || typeof body.phone !== "string") throw new Error("No phone number");
      setPhone({ state: "shown", number: body.phone });
    } catch {
      setPhone({ state: "failed" });
    }
  }

  if (phone.state === "shown") {
    return (
      <a ref={focus} href={`tel:${phone.number.replace(/[^\d+]/g, "")}`} className={ACTION}>
        {phone.number}
      </a>
    );
  }
  return (
    <>
      <button type="button" onClick={reveal} disabled={phone.state === "loading"} className={ACTION}>
        {t(phone.state === "loading" ? "contact.phoneLoading" : "contact.showPhone")}
      </button>
      {phone.state === "failed" && (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {t("contact.phoneFailed")}
        </p>
      )}
    </>
  );
}
