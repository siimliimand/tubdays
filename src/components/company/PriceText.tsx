import { isCompanySupplied } from "@/lib/account/source";
import { formatDate, formatEuro, message } from "@/lib/directory/format";
import type { PriceDisplay } from "@/lib/pricing";

/** A public price with its source and date, or the request to ask. Never a calculated total. */
export function PriceText({ price }: { price: PriceDisplay }) {
  if (price.kind !== "from") return <p className="text-zinc-600 dark:text-zinc-400">{message("directory.price.ask")}</p>;
  const { amount, source, checkedAt } = price;
  return (
    <div>
      <p className="text-lg font-semibold">{message("directory.price.from", { price: formatEuro(amount) })}</p>
      {source && checkedAt && (
        <p className="text-xs text-zinc-500">
          {isCompanySupplied(source)
            ? message("account.price.supplied", { date: formatDate(checkedAt) })
            : message("directory.price.source", { source: hostname(source), date: formatDate(checkedAt) })}
        </p>
      )}
    </div>
  );
}

/** The source is named, not linked: visits to a company are counted through /go/ only. */
function hostname(url: string): string {
  return URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, "") : url;
}
