/** Estonian display formatting. Safe to use in client components. */
import { t, type MessageKey } from "@/lib/i18n";
import type { PriceDisplay } from "@/lib/pricing";

/** Cents as "80 €" or "89,50 €". */
export function formatEuro(cents: number): string {
  const euros = cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ",");
  return `${euros}\u00a0€`;
}

/** The text of a map marker: the "from" price, or "Küsi" so that every marker looks alike. */
export function priceLabel(price: PriceDisplay): string {
  return price.kind === "from" ? formatEuro(price.amount) : t("map.marker.ask");
}

/** `YYYY-MM-DD` as "15.01.2027". */
export function formatDate(date: string): string {
  return date.split("-").reverse().join(".");
}

/** One or more days for a button or a bar: "9. jaan", "23.–24. jaan", "30. jaan – 2. veebr". */
export function formatDays(from: string, to = from): string {
  const months = t("calendar.months.short").split(" ");
  const day = (date: string) => `${Number(date.slice(8))}.`;
  const month = (date: string) => months[Number(date.slice(5, 7)) - 1];
  if (to <= from) return `${day(from)} ${month(from)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${day(from)}–${day(to)} ${month(to)}`;
  return `${day(from)} ${month(from)} – ${day(to)} ${month(to)}`;
}

/** A message with its `{name}` placeholders filled. */
export function message(key: MessageKey, values: Record<string, string | number> = {}): string {
  return t(key).replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
}
