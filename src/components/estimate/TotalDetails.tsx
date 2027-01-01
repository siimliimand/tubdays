/** What the estimated total of a result card is made of, or why there is none. */
import { formatEuro, message } from "@/lib/directory/format";
import type { CardEstimate } from "@/lib/estimate";
import { lineLabel, reasonText } from "@/lib/estimate/format";
import { t } from "@/lib/i18n";

export function TotalDetails({ estimate }: { estimate: CardEstimate }) {
  const { result, name, mode } = estimate;
  if (!result.ok) {
    // What the visitor has not chosen yet is said once above the list, not on every card.
    if (result.reason === "NO_DATE" || result.reason === "NO_PLACE") return null;
    return <p className="text-sm text-muted">{reasonText(result.reason, result.requiredDays)}</p>;
  }
  return (
    // Above the link that covers the card.
    <details className="relative z-10 self-start text-sm">
      <summary className="cursor-pointer py-1 font-semibold text-link">{t("estimate.breakdown")}</summary>
      <p className="text-muted">{message(`estimate.summary.${mode}`, { name, days: result.days })}</p>
      <ul>
        {result.quote.lines.map((line, i) => (
          <li key={i} className="flex justify-between gap-4">
            <span>{lineLabel(line)}</span>
            <span>{formatEuro(line.total)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
