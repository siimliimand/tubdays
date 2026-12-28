/** The stored settings as the availability engine takes them. */
import type { LocalTime, Product } from "@/lib/availability";

/**
 * For `rentalInterval` and `blockedInterval`. A rental runs from the start of the delivery window on
 * the first day to the pick-up time on the end date. Only for settings that have their times
 * (`bookingReady` says `times` otherwise).
 */
export function rentalRules(
  settings: { deliveryFrom: string | null; deliveryTo: string | null; pickupBy: string | null },
  buffer?: { beforeHours: number; afterHours: number } | null,
): Product {
  const time = (value: string | null): LocalTime => {
    if (value === null) throw new RangeError("Booking times are not set");
    return value as LocalTime;
  };
  return {
    deliveryWindow: { from: time(settings.deliveryFrom), to: time(settings.deliveryTo) },
    pickupWindow: { from: time(settings.pickupBy), to: time(settings.pickupBy) },
    bufferBeforeHours: buffer?.beforeHours ?? 0,
    bufferAfterHours: buffer?.afterHours ?? 0,
  };
}
