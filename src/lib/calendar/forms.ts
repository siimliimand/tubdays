/** The calendar form of the dashboard. */
import { z } from "zod";
import { PRODUCT_TYPES, type ProductType } from "@/lib/db/validation";
import type { FieldErrors, Parsed } from "@/lib/admin/forms";
import { normalizeFeedUrl } from "@/lib/ical";
import { t } from "@/lib/i18n";

export const MAX_LABEL = 60;
const MAX_KEYWORDS = 20;
const MAX_KEYWORD = 50;
const MAX_URL = 2000;

export interface FeedSettings {
  label: string;
  productType: ProductType | null;
  /** The unit the calendar is for; `null` while the company has none or has not said. */
  unitId: string | null;
  allDayOnly: boolean;
  includeKeywords: string[];
  excludeKeywords: string[];
}

export interface FeedInput extends FeedSettings {
  /** `null` keeps the stored link; only allowed when editing. */
  url: string | null;
}

/** Comma- or line-separated words. */
const words = (value: string) => [...new Set(value.split(/[,\n]/).map((word) => word.trim()).filter(Boolean))];

const keywords = z.array(z.string().max(MAX_KEYWORD)).max(MAX_KEYWORDS);

export function parseFeedForm(form: FormData, { needsUrl }: { needsUrl: boolean }): Parsed<FeedInput> {
  const errors: FieldErrors = {};
  const text = (name: string) => String(form.get(name) ?? "").trim();

  const label = text("label");
  if (!label) errors.label = t("calendar.error.label");
  else if (label.length > MAX_LABEL) errors.label = t("calendar.error.labelLong");

  const typed = text("url");
  const url = typed && typed.length <= MAX_URL ? (normalizeFeedUrl(typed)?.href ?? null) : null;
  if (typed ? !url : needsUrl) errors.url = t("calendar.error.url");

  const list = (name: "include" | "exclude") => {
    const parsed = keywords.safeParse(words(text(name)));
    if (!parsed.success) errors[name] = t("calendar.error.keywords");
    return parsed.data ?? [];
  };
  const includeKeywords = list("include");
  const excludeKeywords = list("exclude");
  const productType = PRODUCT_TYPES.find((type) => type === text("productType")) ?? null;

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { url, label, productType, unitId: text("unitId") || null, allDayOnly: form.has("allDayOnly"), includeKeywords, excludeKeywords },
  };
}
