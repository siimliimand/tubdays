/** Estonian wording of an estimate. Safe to use in client components. */
import { formatDate, message } from "@/lib/directory/format";
import type { QuoteLine } from "@/lib/pricing/types";
import type { NoTotalReason } from "./calculate";

export function lineLabel({ labelKey, params, quantity }: QuoteLine): string {
  switch (labelKey) {
    case "pricing.line.weekdayDay":
      return message("estimate.line.weekday", { date: formatDate(String(params.date)) });
    case "pricing.line.weekendDay":
      return message("estimate.line.weekend", { date: formatDate(String(params.date)) });
    case "pricing.line.holidayDay":
      return message("estimate.line.holiday", { date: formatDate(String(params.date)) });
    case "pricing.line.extraDay":
      return message("estimate.line.extraDay", { date: formatDate(String(params.date)) });
    case "pricing.line.package":
      return String(params.name);
    case "pricing.line.delivery":
    case "pricing.line.deliveryRoundTrip":
      return message(labelKey === "pricing.line.delivery" ? "estimate.line.delivery" : "estimate.line.roundTrip", {
        km: Math.round(Number(params.distanceKm)),
      });
    case "pricing.line.pickup":
      return message("estimate.line.pickup");
    case "pricing.line.extra":
      return quantity > 1 ? `${params.name} × ${quantity}` : String(params.name);
  }
}

export function reasonText(reason: NoTotalReason, requiredDays?: number): string {
  return message(`estimate.reason.${reason}`, { days: requiredDays ?? 0 });
}
