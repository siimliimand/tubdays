/** The estimated total of a result card, or why there is none. */
import { formatEuro, message } from "@/lib/directory/format";
import type { CardEstimate } from "@/lib/estimate";
import { lineLabel, reasonText } from "@/lib/estimate/format";
import { t } from "@/lib/i18n";

export function CardTotal({ estimate }: { estimate: CardEstimate }) {
  const { result, name, mode } = estimate;
  if (!result.ok) {
    return <p className="text-sm text-zinc-600 dark:text-zinc-400">{reasonText(result.reason, result.requiredDays)}</p>;
  }
  return (
    <div className="flex flex-col gap-1">
      <p className="font-semibold">{message("estimate.total", { price: formatEuro(result.quote.total) })}</p>
      <p className="text-xs text-zinc-500">
        {message(`estimate.summary.${mode}`, { name, days: result.days })}
      </p>
      <details className="text-sm">
        <summary className="cursor-pointer">{t("estimate.breakdown")}</summary>
        <ul>
          {result.quote.lines.map((line, i) => (
            <li key={i} className="flex justify-between gap-4">
              <span>{lineLabel(line)}</span>
              <span>{formatEuro(line.total)}</span>
            </li>
          ))}
        </ul>
        {mode === "delivery" && <p className="text-xs text-zinc-500">{t("search.distanceNote")}</p>}
      </details>
    </div>
  );
}
