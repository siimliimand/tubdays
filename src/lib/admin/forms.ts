/** Turns the admin forms into validated values, with one message per wrong field. */
import { z } from "zod";
import { parseMoney } from "@/lib/db/import/parse";
import type { ImportReport } from "@/lib/db/import/run";
import {
  COMPANY_STATUSES,
  COMPANY_TYPES,
  deliveryRuleSchema,
  DELIVERY_TYPES,
  OUTREACH_STATUSES,
  PRODUCT_TYPES,
  serviceAreaSchema,
  type DeliveryRuleInput,
  type ServiceAreaInput,
} from "@/lib/db/validation";
import { t, type MessageKey } from "@/lib/i18n";
import { isLocalDate, type LocalDate } from "@/lib/pricing";

export type FieldErrors = Record<string, string>;
export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

/** What a form action returns to its form. */
export interface FormState {
  saved?: boolean;
  errors?: FieldErrors;
}

/** Blank rows offered for new products. */
export const NEW_PRODUCT_ROWS = 2;
const MAX_PRODUCT_ROWS = 100;

function reader(form: FormData) {
  const errors: FieldErrors = {};
  const fail = (name: string, message: MessageKey) => {
    errors[name] ??= t(message);
  };
  const text = (name: string): string => {
    const value = form.get(name);
    return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "";
  };
  /** A blank field is `null`; an unreadable one is also an error. */
  function read<T>(name: string, parse: (value: string) => T | undefined, message: MessageKey): T | null {
    const value = text(name);
    if (!value) return null;
    const parsed = parse(value);
    if (parsed === undefined) fail(name, message);
    return parsed ?? null;
  }
  const result = <T>(value: () => T): Parsed<T> =>
    Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: value() };

  return { errors, fail, text, read, result, optional: (name: string) => text(name) || null };
}

const decimal = (value: string) => {
  const text = value.replace(/\s/g, "");
  return /^\d+([.,]\d+)?$/.test(text) ? Number(text.replace(",", ".")) : undefined;
};
const positive = (value: string) => decimal(value) || undefined;
const between = (min: number, max: number) => (value: string) => {
  const number = decimal(value);
  return number !== undefined && number >= min && number <= max ? number : undefined;
};
const price = (value: string) => parseMoney(value) || undefined;
const oneOf =
  <T extends string>(values: readonly T[]) =>
  (value: string) =>
    values.find((v) => v === value);
/** As the CSV import reads it, so that a stored address never blocks saving an untouched form. */
const url = (value: string) => {
  if (/\s/.test(value)) return undefined;
  const text = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  if (!URL.canParse(text)) return undefined;
  const { protocol, hostname } = new URL(text);
  return /^https?:$/.test(protocol) && hostname.includes(".") ? text : undefined;
};
const phone = (value: string) => {
  const digits = value.replace(/\D/g, "").length;
  return /^\+?[\d\s()-]+$/.test(value) && digits >= 5 && digits <= 15 ? value : undefined;
};
const pastDate = (today: LocalDate) => (value: string) =>
  isLocalDate(value) && value <= today ? value : undefined;

export function parseDetails(form: FormData, today: LocalDate) {
  const { fail, text, read, result, optional } = reader(form);

  const required = <T>(name: string, value: T | null): T | null => {
    if (!text(name)) fail(name, "admin.error.required");
    return value;
  };
  const name = required("name", text("name"));
  // The same bounds as the CSV import.
  const lat = required("lat", read("lat", between(57.5, 59.9), "admin.error.latitude"));
  const lng = required("lng", read("lng", between(21.5, 28.3), "admin.error.longitude"));
  const type = required("type", read("type", oneOf(COMPANY_TYPES), "admin.error.choice"));
  const status = required("status", read("status", oneOf(COMPANY_STATUSES), "admin.error.choice"));
  const rest = {
    legalName: optional("legalName"),
    registryCode: read("registryCode", (v) => (/^\d{8}$/.test(v) ? v : undefined), "admin.error.registryCode"),
    description: optional("description"),
    address: optional("address"),
    website: read("website", url, "admin.error.url"),
    email: read("email", (v) => (z.email().safeParse(v).success ? v : undefined), "admin.error.email"),
    phone: read("phone", phone, "admin.error.phone"),
    facebook: read("facebook", url, "admin.error.url"),
    instagram: read("instagram", url, "admin.error.url"),
    lastCheckedAt: read("lastCheckedAt", pastDate(today), "admin.error.date"),
  };
  // The status the form showed. A form left open must not undo a removal made since.
  const previousStatus = text("previousStatus");
  return result(() => ({ ...rest, name: name!, lat: lat!, lng: lng!, type: type!, status: status!, previousStatus }));
}

export type DetailsInput = Extract<ReturnType<typeof parseDetails>, { ok: true }>["value"];

export interface PriceInput {
  amount: number;
  sourceUrl: string;
  checkedAt: string;
  note: string | null;
}

export interface ProductInput {
  /** `null` for a new product. */
  id: string | null;
  type: (typeof PRODUCT_TYPES)[number];
  name: string;
  capacityPersons: number | null;
  active: boolean;
  price: PriceInput | null;
}

export interface OfferInput {
  products: ProductInput[];
  /** The company-wide "from" price. */
  price: PriceInput | null;
  /** Radius and county areas; polygons aren't edited here. */
  areas: ServiceAreaInput[];
  /** `null` when nothing at all is known about delivery. */
  delivery: DeliveryRuleInput | null;
}

export function parseOffer(form: FormData, today: LocalDate): Parsed<OfferInput> {
  const { errors, fail, text, read, result, optional } = reader(form);

  /** The fields `<prefix>.price`, `.source`, `.checked` and `.note`. */
  function priceAt(prefix: string): PriceInput | null {
    if (!text(`${prefix}.price`)) return null;
    const amount = read(`${prefix}.price`, price, "admin.error.price");
    const sourceUrl = read(`${prefix}.source`, url, "admin.error.url");
    const checkedAt = read(`${prefix}.checked`, pastDate(today), "admin.error.date");
    // A price without its source and date is never shown (docs/02 §2.4).
    if (!text(`${prefix}.source`)) fail(`${prefix}.source`, "admin.error.required");
    if (!text(`${prefix}.checked`)) fail(`${prefix}.checked`, "admin.error.required");
    return amount && sourceUrl && checkedAt
      ? { amount, sourceUrl, checkedAt, note: optional(`${prefix}.note`) }
      : null;
  }

  const rows = Math.min(Number(text("products")) || 0, MAX_PRODUCT_ROWS);
  const products: ProductInput[] = [];
  for (let i = 0; i < rows; i++) {
    const prefix = `product.${i}`;
    const id = optional(`${prefix}.id`);
    // An untouched blank row for a new product.
    if (!id && ["type", "name", "capacity", "price"].every((field) => !text(`${prefix}.${field}`))) continue;

    const type = read(`${prefix}.type`, oneOf(PRODUCT_TYPES), "admin.error.choice");
    if (!text(`${prefix}.type`)) fail(`${prefix}.type`, "admin.error.required");
    if (!text(`${prefix}.name`)) fail(`${prefix}.name`, "admin.error.required");
    const capacityPersons = read(
      `${prefix}.capacity`,
      (v) => (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 100 ? Number(v) : undefined),
      "admin.error.capacity",
    );
    products.push({
      id,
      type: type!,
      name: text(`${prefix}.name`),
      capacityPersons,
      active: form.has(`${prefix}.active`),
      price: priceAt(prefix),
    });
  }

  const companyPrice = priceAt("company");

  const areas: ServiceAreaInput[] = [];
  const radiusKm = read("radiusKm", positive, "admin.error.distance");
  if (radiusKm !== null) areas.push({ type: "radius", radiusKm });
  const countyCodes = form.getAll("county").map(String).sort();
  if (countyCodes.length) {
    const county = serviceAreaSchema.safeParse({ type: "county", countyCodes });
    if (county.success) areas.push(county.data);
    else fail("county", "admin.error.choice");
  }

  const delivery = parseDelivery();

  function parseDelivery(): DeliveryRuleInput | null {
    const type = read("delivery.type", oneOf(DELIVERY_TYPES), "admin.error.choice");
    const maxKm = read("delivery.maxKm", positive, "admin.error.distance");
    const selfPickup = form.has("delivery.selfPickup");

    const used: Record<string, readonly string[]> = {
      free: [],
      fixed: ["amount"],
      per_km: ["perKm", "freeKm", "minFee"],
      bands: ["bands"],
    };
    for (const field of ["amount", "perKm", "freeKm", "minFee", "bands"]) {
      if (text(`delivery.${field}`) && !(type && used[type].includes(field))) {
        fail(`delivery.${field}`, "admin.error.unused");
      }
    }
    if (!type) {
      if (form.has("delivery.roundTrip")) fail("delivery.roundTrip", "admin.error.unused");
      if (maxKm === null && !selfPickup) return null;
      return { type: null, params: null, maxKm, selfPickup };
    }

    const money = (field: string) => read(`delivery.${field}`, parseMoney, "admin.error.amount") ?? undefined;
    const needs = { free: null, fixed: "amount", per_km: "perKm", bands: "bands" }[type];
    if (needs && !text(`delivery.${needs}`)) fail(`delivery.${needs}`, "admin.error.required");

    const bands = () =>
      read(
        "delivery.bands",
        (value) => {
          const parsed = value
            .split(";")
            .map((band) => band.trim())
            .filter(Boolean)
            .map((band) => {
              const [km, fee, ...extra] = band.split(":");
              return { toKm: positive(km), fee: parseMoney(fee ?? ""), extra: extra.length };
            });
          if (!parsed.length || parsed.some((b) => !b.toKm || b.fee === undefined || b.extra)) return undefined;
          if (new Set(parsed.map((b) => b.toKm)).size !== parsed.length) return undefined;
          return parsed.map((b) => ({ toKm: b.toKm!, fee: b.fee! }));
        },
        "admin.error.bands",
      ) ?? undefined;

    const params = {
      free: () => ({}),
      fixed: () => ({ amount: money("amount") }),
      per_km: () => ({
        perKm: money("perKm"),
        freeKm: read("delivery.freeKm", decimal, "admin.error.distance") ?? undefined,
        minFee: money("minFee"),
      }),
      bands: () => ({ bands: bands() }),
    }[type]();

    // Drop blanks so the stored JSON has no empty keys, as the import does.
    const filled = Object.fromEntries(
      Object.entries({ ...params, roundTrip: form.has("delivery.roundTrip") || undefined }).filter(
        ([, v]) => v !== undefined,
      ),
    );
    const rule = deliveryRuleSchema.safeParse({ type, params: filled, maxKm, selfPickup });
    if (rule.success) return rule.data;
    // Usually the field at fault already has its message.
    if (!Object.keys(errors).some((name) => name.startsWith("delivery."))) fail("delivery.type", "admin.error.choice");
    return null;
  }

  return result(() => ({ products, price: companyPrice, areas, delivery }));
}

export function parseOutreach(form: FormData, today: LocalDate) {
  const { fail, text, read, result, optional } = reader(form);
  const status = read("status", oneOf(OUTREACH_STATUSES), "admin.error.choice");
  if (!text("status")) fail("status", "admin.error.required");
  const values = {
    lastContactAt: read("lastContactAt", pastDate(today), "admin.error.date"),
    channel: optional("channel"),
    notes: optional("notes"),
    doNotContact: form.has("doNotContact"),
  };
  return result(() => ({ status: status!, ...values }));
}

export type OutreachInput = Extract<ReturnType<typeof parseOutreach>, { ok: true }>["value"];

/** What the import action returns: a preview, the result of an import, or why the file was refused. */
export interface ImportState {
  error?: string;
  report?: ImportReport;
  /** The report describes what was written, not what would be. */
  applied?: boolean;
}
