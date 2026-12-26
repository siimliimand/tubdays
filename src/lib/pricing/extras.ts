/** Extras: mandatory ones plus the customer's selection. */
import type { Extra, ExtraSelection, QuoteError, QuoteLine } from "./types";

/** Far above any real order; keeps customer input from producing absurd or unsafe totals. */
const MAX_QUANTITY = 1000;

export function extrasPrice(
  extras: readonly Extra[],
  selections: readonly ExtraSelection[],
  days: number,
): { ok: true; lines: QuoteLine[]; ruleIds: string[] } | { ok: false; error: QuoteError } {
  const known = new Set(extras.map((extra) => extra.id));
  for (const { id, quantity } of selections) {
    if (!known.has(id)) return { ok: false, error: { code: "UNKNOWN_EXTRA", extraId: id } };
    if (quantity !== undefined && !(Number.isInteger(quantity) && quantity > 0 && quantity <= MAX_QUANTITY)) {
      return { ok: false, error: { code: "INVALID_QUANTITY", extraId: id } };
    }
  }

  const selected = new Map(selections.map((selection) => [selection.id, selection]));
  const included = extras.filter((extra) => extra.mandatory || selected.has(extra.id));

  const lines = included.map((extra): QuoteLine => {
    const quantity = {
      per_booking: 1,
      per_day: days,
      per_unit: selected.get(extra.id)?.quantity ?? 1,
    }[extra.priceType];
    return {
      kind: "extra",
      labelKey: "pricing.line.extra",
      params: { name: extra.name },
      quantity,
      unitAmount: extra.price,
      total: extra.price * quantity,
    };
  });

  return { ok: true, lines, ruleIds: included.map((extra) => extra.id) };
}
