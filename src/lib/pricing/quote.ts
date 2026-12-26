import { eachDay, isLocalDate } from "./dates";
import { deliveryPrice } from "./delivery";
import { extrasPrice } from "./extras";
import { rentalPrice, unmetMinLength } from "./rental";
import type {
  DeliveryRule,
  Extra,
  PricingProduct,
  QuoteError,
  QuoteLine,
  QuoteRequest,
  QuoteResult,
} from "./types";

function fail(error: QuoteError): QuoteResult {
  return { ok: false, error };
}

/** Bad amounts are a mistake in the caller's data mapping, not a business error, so they throw. */
function assertAmounts(lines: readonly QuoteLine[]): void {
  for (const { labelKey, unitAmount, total } of lines) {
    for (const amount of [unitAmount, total]) {
      if (!Number.isSafeInteger(amount) || amount < 0) {
        throw new RangeError(`Amounts must be non-negative integer cents, got ${amount} on ${labelKey}`);
      }
    }
  }
}

export function quote(
  product: PricingProduct,
  deliveryRule: DeliveryRule,
  extras: readonly Extra[],
  request: QuoteRequest,
): QuoteResult {
  const { start, end, fulfilment } = request;
  if (!isLocalDate(start) || !isLocalDate(end) || end <= start) return fail({ code: "INVALID_RANGE" });

  const days = eachDay(start, end);
  const requiredDays = unmetMinLength(product, days);
  if (requiredDays !== null) return fail({ code: "MIN_LENGTH", requiredDays });

  const delivery = deliveryPrice(deliveryRule, fulfilment);
  if (!delivery.ok) return fail(delivery.error);

  const chosenExtras = extrasPrice(extras, request.extras ?? [], days.length);
  if (!chosenExtras.ok) return fail(chosenExtras.error);

  const rental = rentalPrice(product, days);
  const lines = [...rental.lines, delivery.line, ...chosenExtras.lines];
  assertAmounts(lines);

  return {
    ok: true,
    quote: {
      lines,
      total: lines.reduce((sum, line) => sum + line.total, 0),
      appliedRuleIds: [...new Set([...rental.ruleIds, deliveryRule.id, ...chosenExtras.ruleIds])],
    },
  };
}
