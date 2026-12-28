/** What is still missing before booking can be turned on, each with the way to fix it. */
import Link from "next/link";
import type { MissingPart } from "@/lib/booking-setup/types";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { t } from "@/lib/i18n";

export function Checklist({ slug, missing }: { slug: string; missing: readonly MissingPart[] }) {
  const base = `/minu/${encodeURIComponent(slug)}`;
  const fix: Partial<Record<MissingPart, string>> = {
    // The dashboard asks there to accept the current terms.
    terms: `${base}#terms`,
    unit: `${base}/broneerimine#units`,
    rate: `${base}/hinnad`,
    fulfilment: base,
    times: `${base}/broneerimine#times`,
    texts: `${base}/broneerimine#times`,
    calendars: `${base}/kalendrid`,
  };
  return (
    <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
      {missing.map((part) => {
        const text =
          part === "allowed" ? message("setup.missing.allowed", { contact: CONTACT_EMAIL }) : t(`setup.missing.${part}`);
        const href = fix[part];
        return (
          <li key={part}>
            {href ? (
              <Link href={href} prefetch={false} className="underline">
                {text}
              </Link>
            ) : (
              text
            )}
          </li>
        );
      })}
    </ul>
  );
}
