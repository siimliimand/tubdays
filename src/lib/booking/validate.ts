import { z } from "zod";
import { t, type MessageKey } from "@/lib/i18n";
import {
  MAX_ADDRESS,
  MAX_NAME,
  MAX_NOTES,
  MAX_PHONE,
  type BookingErrors,
  type BookingField,
  type Selection,
} from "./form";

const error = (key: MessageKey) => ({ error: t(key), abort: true });

/** One line: control characters can't reach a subject or add lines to an email. */
const line = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/[\s\p{Cc}]+/gu, " ").trim())
    .pipe(z.string().max(max, error("booking.error.tooLong")));

const phone = line(MAX_PHONE).refine((value) => {
  const digits = value.replace(/\D/g, "").length;
  return !value || (/^\+?[\d\s()-]+$/.test(value) && digits >= 5 && digits <= 15);
}, error("booking.error.phone"));

const email = z
  .string()
  .trim()
  .pipe(z.union([z.literal(""), z.email(error("booking.error.email")).max(254, error("booking.error.tooLong"))]));

/** Browsers send line breaks as CRLF but count them as one character. */
const notes = z
  .string()
  .transform((value) => value.replace(/\r\n?/g, "\n").trim())
  .pipe(z.string().max(MAX_NOTES, error("booking.error.tooLong")));

const contact = z.object({ name: line(MAX_NAME), email, phone, notes });

export type Contact = z.infer<typeof contact>;

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

export function selectionOf(form: FormData): Selection {
  return {
    productId: text(form, "productId"),
    startDate: text(form, "startDate"),
    endDate: text(form, "endDate"),
    fulfilment: text(form, "fulfilment") === "delivery" ? "delivery" : "pickup",
    address: text(form, "address").slice(0, MAX_ADDRESS),
    addressQuery: text(form, "addressQuery").slice(0, MAX_ADDRESS),
    extras: form.getAll("extra").filter((value) => typeof value === "string").slice(0, 50),
  };
}

export type ParsedContact = { ok: true; value: Contact } | { ok: false; errors: BookingErrors };

/** The contact fields, of which `required` may not be empty. */
export function parseContact(form: FormData, required: readonly (keyof Contact)[]): ParsedContact {
  const raw = Object.fromEntries(Object.keys(contact.shape).map((name) => [name, text(form, name)]));
  const errors: BookingErrors = {};
  const parsed = contact.safeParse(raw);
  for (const issue of parsed.success ? [] : parsed.error.issues) errors[issue.path[0] as BookingField] ??= issue.message;
  for (const name of required) if (!raw[name].trim()) errors[name] ??= t("booking.error.required");
  return !parsed.success || Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: parsed.data };
}
