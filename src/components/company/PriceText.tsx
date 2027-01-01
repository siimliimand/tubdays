import { isCompanySupplied } from "@/lib/account/source";
import { formatDate, formatEuro, message } from "@/lib/directory/format";
import type { PriceDisplay } from "@/lib/pricing";

/** Where a public price is from and when it was checked. */
export function priceSource(price: PriceDisplay): string | undefined {
  if (price.kind !== "from" || !price.source || !price.checkedAt) return undefined;
  const { source, checkedAt } = price;
  return isCompanySupplied(source)
    ? message("account.price.supplied", { date: formatDate(checkedAt) })
    : message("directory.price.source", { source: hostname(source), date: formatDate(checkedAt) });
}

/** A public price with its source and date, or the request to ask. Never a calculated total. */
export function PriceText({ price }: { price: PriceDisplay }) {
  if (price.kind !== "from") return <p className="text-xl font-bold">{message("directory.price.ask")}</p>;
  const source = priceSource(price);
  return (
    <div>
      <p className="text-xl font-bold">{message("directory.price.from", { price: formatEuro(price.amount) })}</p>
      {source && <p className="text-sm text-muted">{source}</p>}
    </div>
  );
}

/** The source is named, not linked: visits to a company are counted through /go/ only. */
function hostname(url: string): string {
  return URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, "") : url;
}
