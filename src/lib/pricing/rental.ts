/** Rental part of a quote: daily prices, extra days, packages and minimum length. */
import { dayOfWeek, diffDays } from "./dates";
import { classifyDay } from "./day-class";
import type {
  DateRange,
  DayClass,
  LabelKey,
  LocalDate,
  Money,
  PricingProduct,
  QuoteLine,
  SeasonRule,
} from "./types";

/** Which price to use when a day class has none. `weekday` always exists on the base prices. */
const CLASS_FALLBACK: Record<DayClass, readonly DayClass[]> = {
  holiday: ["holiday", "weekend", "weekday"],
  weekend: ["weekend", "weekday"],
  weekday: ["weekday"],
};

const DAY_LABEL: Record<DayClass, LabelKey> = {
  weekday: "pricing.line.weekdayDay",
  weekend: "pricing.line.weekendDay",
  holiday: "pricing.line.holidayDay",
};

function inRange(date: LocalDate, range: DateRange): boolean {
  return range.from <= date && date <= range.to;
}

function rangeLength(season: SeasonRule): number {
  return diffDays(season.range.from, season.range.to);
}

/** The normal price of one day, ignoring extra-day pricing. */
export function dailyPrice(
  product: PricingProduct,
  date: LocalDate,
  dayClass: DayClass = classifyDay(date, product.weekendDays),
): { amount: Money; seasonId?: string } {
  // The sort is stable, so of two equally long seasons the one listed first stays first.
  const seasons = (product.seasons ?? [])
    .filter((season) => inRange(date, season.range))
    .sort((a, b) => rangeLength(a) - rangeLength(b));

  for (const candidate of CLASS_FALLBACK[dayClass]) {
    for (const season of seasons) {
      const amount = season.prices[candidate];
      if (amount !== undefined) return { amount, seasonId: season.id };
    }
    const amount = product.prices[candidate];
    if (amount !== undefined) return { amount };
  }
  return { amount: product.prices.weekday };
}

export interface RentalPrice {
  lines: QuoteLine[];
  ruleIds: string[];
}

function line(labelKey: LabelKey, date: LocalDate, amount: Money): QuoteLine {
  return { kind: "rental_day", labelKey, params: { date }, quantity: 1, unitAmount: amount, total: amount };
}

function dayByDay(product: PricingProduct, days: readonly LocalDate[]): RentalPrice {
  const ruleIds: string[] = [];
  const lines = days.map((date, index) => {
    const dayClass = classifyDay(date, product.weekendDays);
    const keepsHolidayPrice = dayClass === "holiday" && product.holidayOverridesExtraDay;
    if (index > 0 && product.extraDay !== undefined && !keepsHolidayPrice) {
      return line("pricing.line.extraDay", date, product.extraDay);
    }
    const { amount, seasonId } = dailyPrice(product, date, dayClass);
    if (seasonId) ruleIds.push(seasonId);
    return line(DAY_LABEL[dayClass], date, amount);
  });
  return { lines, ruleIds };
}

/**
 * Prices the given consecutive rental days. A package matching the start weekday and length is used
 * when it costs no more than the day-by-day price.
 */
export function rentalPrice(product: PricingProduct, days: readonly LocalDate[]): RentalPrice {
  const separate = dayByDay(product, days);

  const startDay = dayOfWeek(days[0]);
  const [cheapest] = (product.packages ?? [])
    .filter((pkg) => pkg.startDay === startDay && pkg.length === days.length)
    .sort((a, b) => a.price - b.price);

  const separateTotal = separate.lines.reduce((sum, { total }) => sum + total, 0);
  if (!cheapest || cheapest.price > separateTotal) return separate;

  return {
    lines: [
      {
        kind: "package",
        labelKey: "pricing.line.package",
        params: { name: cheapest.name, days: days.length },
        quantity: 1,
        unitAmount: cheapest.price,
        total: cheapest.price,
      },
    ],
    ruleIds: [cheapest.id],
  };
}

/** The required number of days if the rental breaks a minimum length rule, otherwise `null`. */
export function unmetMinLength(product: PricingProduct, days: readonly LocalDate[]): number | null {
  const unmet = (product.minLengths ?? [])
    .filter(({ range }) => !range || days.some((date) => inRange(date, range)))
    .map((rule) => rule.days)
    .filter((required) => days.length < required);
  return unmet.length > 0 ? Math.max(...unmet) : null;
}
