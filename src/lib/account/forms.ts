/**
 * The claim and dashboard forms. The dashboard's are checked by the admin's own parsers so that both
 * follow the same rules: what a company may not set is filled in here and whatever was submitted for it
 * is thrown away.
 */
import { z } from "zod";
import { parseDetails, parseOffer, type DetailsInput, type OfferInput, type Parsed, type PriceInput } from "@/lib/admin/forms";
import type { CompanyDetail } from "@/lib/admin/queries";
import { t, type MessageKey } from "@/lib/i18n";
import type { LocalDate } from "@/lib/pricing";

export const CONTACT_FIELDS = ["description", "website", "email", "phone", "facebook", "instagram"] as const;
export type ContactInput = Pick<DetailsInput, (typeof CONTACT_FIELDS)[number]>;

export function parseCompanyContacts(
  form: FormData,
  company: CompanyDetail["company"],
  today: LocalDate,
): Parsed<ContactInput> {
  const data = new FormData();
  for (const field of CONTACT_FIELDS) data.set(field, form.get(field) ?? "");
  // The details parser wants these too. They are never written from here.
  data.set("name", company.name);
  data.set("lat", String(company.lat));
  data.set("lng", String(company.lng));
  data.set("type", company.type);
  data.set("status", company.status);

  const parsed = parseDetails(data, today);
  if (!parsed.ok) return parsed;
  const { description, website, email, phone, facebook, instagram } = parsed.value;
  return { ok: true, value: { description, website, email, phone, facebook, instagram } };
}

/** The products form. Source and date of a price are never taken from the request. */
export function parseCompanyOffer(
  form: FormData,
  today: LocalDate,
  source: string,
  stored: CompanyDetail["prices"],
): Parsed<OfferInput> {
  const data = new FormData();
  for (const [name, value] of form) data.append(name, value);
  const rows = Math.min(Number(form.get("products")) || 0, 100);
  for (const prefix of [...Array.from({ length: rows }, (_, i) => `product.${i}`), "company"]) {
    data.set(`${prefix}.source`, source);
    data.set(`${prefix}.checked`, today);
    data.delete(`${prefix}.note`);
  }

  const parsed = parseOffer(data, today);
  if (!parsed.ok) return parsed;

  /**
   * A price the company supplied earlier keeps its date until the amount changes, so that saving
   * something else doesn't count as confirming it.
   */
  const dated = (productId: string | null, price: PriceInput | null): PriceInput | null => {
    const old = stored.find((p) => p.productId === productId);
    return price && old?.sourceUrl === source && old.amount === price.amount
      ? { ...price, checkedAt: old.checkedAt }
      : price;
  };
  const { products, price, ...rest } = parsed.value;
  return {
    ok: true,
    value: {
      ...rest,
      products: products.map((p) => ({ ...p, price: p.id ? dated(p.id, p.price) : p.price })),
      price: dated(null, price),
    },
  };
}

const optional = <T extends z.ZodType>(schema: T) => z.union([z.literal("").transform(() => null), schema]);

const manualClaim = z.object({
  name: z.string().min(2).max(100),
  email: optional(z.email().max(200)),
  phone: optional(z.string().max(30).regex(/^\+?[\d\s()-]{5,}$/)),
  message: optional(z.string().max(1000)),
});

export type ManualClaimInput = z.infer<typeof manualClaim>;

const MANUAL_ERRORS: Record<keyof ManualClaimInput, MessageKey> = {
  name: "account.error.name",
  email: "admin.error.email",
  phone: "admin.error.phone",
  message: "account.error.message",
};

/** A request for the admin to check by hand. They need a way to answer: a phone number or an address. */
export function parseManualClaim(form: FormData): Parsed<ManualClaimInput> {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const parsed = manualClaim.safeParse({
    name: text("name"),
    email: text("email"),
    phone: text("phone"),
    message: text("message"),
  });
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path[0] as keyof ManualClaimInput);
    return { ok: false, errors: Object.fromEntries(fields.map((field) => [field, t(MANUAL_ERRORS[field])])) };
  }
  if (!parsed.data.email && !parsed.data.phone) return { ok: false, errors: { phone: t("account.error.contact") } };
  return { ok: true, value: parsed.data };
}
