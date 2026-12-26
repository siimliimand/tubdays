import { z } from "zod";
import { PRODUCT_TYPES } from "@/lib/db/validation";
import { t, type MessageKey } from "@/lib/i18n";
import { addDays, isLocalDate, type LocalDate } from "@/lib/pricing";
import {
  MAX_DAYS_AFTER_FIRST,
  MAX_MESSAGE,
  MAX_NAME,
  MAX_PEOPLE,
  MAX_PHONE,
  MAX_PLACE,
  type Inquiry,
  type InquiryErrors,
  type InquiryField,
} from "./types";

const error = (key: MessageKey) => ({ error: t(key), abort: true });

/** One line: line breaks and other control characters can't reach a subject or add lines to an email. */
const line = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/[\s\p{Cc}]+/gu, " ").trim())
    .pipe(z.string().max(max, error("inquiry.error.tooLong")));
const required = (max: number) => line(max).pipe(z.string().min(1, error("inquiry.error.required")));

const date = z
  .string()
  .min(1, error("inquiry.error.required"))
  .refine(isLocalDate, error("inquiry.error.date"));

const phone = line(MAX_PHONE).refine((value) => {
  const digits = value.replace(/\D/g, "").length;
  return !value || (/^\+?[\d\s()-]+$/.test(value) && digits >= 5 && digits <= 15);
}, error("inquiry.error.phone"));

const schema = z.object({
  dateFrom: date,
  dateTo: date,
  place: required(MAX_PLACE),
  productType: z.enum(["", ...PRODUCT_TYPES], error("inquiry.error.choice")),
  people: z
    .string()
    .trim()
    .refine((v) => !v || (/^\d{1,3}$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_PEOPLE), error("inquiry.error.people")),
  // Browsers send line breaks as CRLF but count them as one character.
  message: z
    .string()
    .transform((value) => value.replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().max(MAX_MESSAGE, error("inquiry.error.tooLong"))),
  name: required(MAX_NAME),
  email: z
    .string()
    .trim()
    .min(1, error("inquiry.error.required"))
    .pipe(z.email(error("inquiry.error.email")).max(254, error("inquiry.error.tooLong"))),
  phone,
  consent: z.literal("on", error("inquiry.error.consent")),
});

export type ParsedInquiry = { ok: true; value: Inquiry } | { ok: false; errors: InquiryErrors };

/** @param today in Estonia: the first day may not be before it. */
export function parseInquiry(form: FormData, today: LocalDate): ParsedInquiry {
  const raw = Object.fromEntries(
    Object.keys(schema.shape).map((name) => {
      const value = form.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  );

  const errors: InquiryErrors = {};
  const fail = (field: InquiryField, key: MessageKey) => (errors[field] ??= t(key));

  const parsed = schema.safeParse(raw);
  for (const issue of parsed.success ? [] : parsed.error.issues) {
    errors[issue.path[0] as InquiryField] ??= issue.message;
  }

  const { dateFrom, dateTo } = raw;
  if (isLocalDate(dateFrom) && dateFrom < today) fail("dateFrom", "inquiry.error.pastDate");
  if (isLocalDate(dateFrom) && isLocalDate(dateTo)) {
    if (dateTo < dateFrom) fail("dateTo", "inquiry.error.dateOrder");
    else if (dateTo > addDays(dateFrom, MAX_DAYS_AFTER_FIRST)) fail("dateTo", "inquiry.error.dateRange");
  }

  if (!parsed.success || Object.keys(errors).length) return { ok: false, errors };
  const { place, productType, people, message, name, email, phone } = parsed.data;
  return {
    ok: true,
    value: {
      dateFrom: parsed.data.dateFrom as LocalDate,
      dateTo: parsed.data.dateTo as LocalDate,
      place,
      productType: productType || null,
      people: people ? Number(people) : null,
      message: message || null,
      name,
      email,
      phone: phone || null,
    },
  };
}
