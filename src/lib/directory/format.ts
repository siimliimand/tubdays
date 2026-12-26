/** Estonian display formatting. Safe to use in client components. */
import { t, type MessageKey } from "@/lib/i18n";

/** Cents as "80 €" or "89,50 €". */
export function formatEuro(cents: number): string {
  const euros = cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ",");
  return `${euros}\u00a0€`;
}

/** `YYYY-MM-DD` as "15.01.2027". */
export function formatDate(date: string): string {
  return date.split("-").reverse().join(".");
}

/** A message with its `{name}` placeholders filled. */
export function message(key: MessageKey, values: Record<string, string | number> = {}): string {
  return t(key).replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
}
