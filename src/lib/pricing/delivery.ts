/** Delivery fee and self pick-up. */
import type { DeliveryRule, Fulfilment, Money, QuoteError, QuoteLine } from "./types";

/** Fee for one trip, or `null` when the distance is beyond the last band. */
function tripFee(rule: DeliveryRule, distanceKm: number): Money | null {
  switch (rule.type) {
    case "free":
      return 0;
    case "fixed":
      return rule.amount;
    case "per_km": {
      // Rounded to metres first, so float noise (25.3 - 10.3 = 15.000000000000002) doesn't add a kilometre.
      const chargeable = Math.max(0, Math.round((distanceKm - (rule.freeKm ?? 0)) * 1000) / 1000);
      return Math.max(Math.ceil(chargeable) * rule.perKm, rule.minFee ?? 0);
    }
    case "bands": {
      const band = [...rule.bands].sort((a, b) => a.toKm - b.toKm).find((b) => distanceKm <= b.toKm);
      return band ? band.fee : null;
    }
  }
}

function maxDistance(rule: DeliveryRule): number {
  const limits = rule.type === "bands" ? [Math.max(0, ...rule.bands.map((band) => band.toKm))] : [];
  if (rule.maxKm !== undefined) limits.push(rule.maxKm);
  return Math.min(Infinity, ...limits);
}

export function deliveryPrice(
  rule: DeliveryRule,
  fulfilment: Fulfilment,
): { ok: true; line: QuoteLine } | { ok: false; error: QuoteError } {
  if (fulfilment.type === "pickup") {
    if (!rule.selfPickup) return { ok: false, error: { code: "PICKUP_NOT_AVAILABLE" } };
    return {
      ok: true,
      line: { kind: "delivery", labelKey: "pricing.line.pickup", params: {}, quantity: 1, unitAmount: 0, total: 0 },
    };
  }

  const { distanceKm } = fulfilment;
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return { ok: false, error: { code: "INVALID_DISTANCE" } };

  const maxKm = maxDistance(rule);
  const fee = distanceKm > maxKm ? null : tripFee(rule, distanceKm);
  if (fee === null) return { ok: false, error: { code: "OUT_OF_AREA", maxKm } };

  const trips = rule.roundTrip ? 2 : 1;
  return {
    ok: true,
    line: {
      kind: "delivery",
      labelKey: rule.roundTrip ? "pricing.line.deliveryRoundTrip" : "pricing.line.delivery",
      params: { distanceKm },
      quantity: trips,
      unitAmount: fee,
      total: fee * trips,
    },
  };
}
