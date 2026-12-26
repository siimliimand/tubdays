import { et, type MessageKey, type Messages } from "./et";

export type { MessageKey, Messages };
export type Locale = "et";

export const DEFAULT_LOCALE: Locale = "et";

// Add "ru" / "en" dictionaries here later (typed as Messages); callers of t() stay unchanged.
const dictionaries: Record<Locale, Messages> = { et };

/** Looks up a message. `locale` defaults to Estonian so callers don't need to change when locales are added. */
export function t(key: MessageKey, locale: Locale = DEFAULT_LOCALE): string {
  return dictionaries[locale][key];
}
