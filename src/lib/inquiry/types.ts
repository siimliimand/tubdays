/** Shapes shared by the inquiry form and its action. Safe to use in client components. */
import type { ProductType } from "@/lib/db/validation";
import type { LocalDate } from "@/lib/pricing";

export const MAX_DAYS_AFTER_FIRST = 30;
export const MAX_PLACE = 100;
export const MAX_NAME = 100;
export const MAX_PHONE = 30;
export const MAX_MESSAGE = 2000;
export const MAX_PEOPLE = 100;

/** The names of the form fields. */
export type InquiryField =
  | "dateFrom"
  | "dateTo"
  | "place"
  | "productType"
  | "people"
  | "message"
  | "name"
  | "email"
  | "phone"
  | "consent";

export type InquiryErrors = Partial<Record<InquiryField, string>>;

/** A validated submission. */
export interface Inquiry {
  dateFrom: LocalDate;
  dateTo: LocalDate;
  place: string;
  productType: ProductType | null;
  people: number | null;
  message: string | null;
  name: string;
  email: string;
  phone: string | null;
}

/** What the action returns to the form. */
export interface InquiryState {
  /** Set once the inquiry is stored. `suppressed`: not in production and no test recipient. */
  result?: "sent" | "suppressed" | "failed";
  errors?: InquiryErrors;
  /** Why nothing was stored, when no single field is at fault. */
  error?: string;
}
