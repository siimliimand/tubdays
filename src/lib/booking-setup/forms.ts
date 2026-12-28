/** Turns the booking forms into validated values, with one message per wrong field. */
import { addDays, asInstant, toInstant, type Interval, type LocalDate as ZoneDate } from "@/lib/availability";
import type { FieldErrors, Parsed } from "@/lib/admin/forms";
import { todayInTallinn } from "@/lib/admin/dates";
import { t, type MessageKey } from "@/lib/i18n";
import { diffDays, isLocalDate } from "@/lib/pricing";

export const MAX_UNITS = 20;
export const MAX_UNIT_NAME = 60;
export const MAX_BUFFER_HOURS = 72;
export const MAX_TEXT = 3000;
export const MAX_NOTE = 200;
export const MAX_BLOCK_DAYS = 366;
/** How far ahead a block may reach, in days. */
export const MAX_BLOCK_AHEAD = 731;

function reader(form: FormData) {
  const errors: FieldErrors = {};
  const fail = (name: string, message: MessageKey) => {
    errors[name] ??= t(message);
  };
  // A browser sends line breaks as two characters, which its own `maxlength` counts as one.
  const text = (name: string) => String(form.get(name) ?? "").replace(/\r\n?/g, "\n").trim();
  const result = <T>(value: () => T): Parsed<T> =>
    Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: value() };
  return { fail, text, result };
}

export interface UnitsInput {
  changed: { id: string; name: string; active: boolean }[];
  added: { productId: string; name: string }[];
  buffers: { productId: string; beforeHours: number; afterHours: number }[];
}

/**
 * Only the company's own products and their units are read, so a request can't change anyone else's.
 * A field the form did not have changes nothing.
 */
export function parseUnits(
  form: FormData,
  products: readonly { id: string }[],
  units: readonly { id: string; productId: string }[],
): Parsed<UnitsInput> {
  const { fail, text, result } = reader(form);
  const name = (field: string) => {
    const value = text(field);
    if (!value) fail(field, "setup.error.unitName");
    else if (value.length > MAX_UNIT_NAME) fail(field, "setup.error.unitNameLong");
    return value;
  };
  const hours = (field: string) => {
    const value = text(field) || "0";
    if (!/^\d+$/.test(value) || Number(value) > MAX_BUFFER_HOURS) fail(field, "setup.error.buffer");
    return Number(value);
  };

  const own = new Set(products.map((product) => product.id));
  const changed = units
    .filter((unit) => own.has(unit.productId) && form.has(`unit.${unit.id}.name`))
    .map(({ id }) => ({ id, name: name(`unit.${id}.name`), active: form.has(`unit.${id}.active`) }));
  const added = products
    .filter(({ id }) => text(`new.${id}`))
    .map(({ id }) => ({ productId: id, name: name(`new.${id}`) }));
  if (added.length && units.length + added.length > MAX_UNITS) fail("units", "setup.error.tooManyUnits");
  const buffers = products
    .filter(({ id }) => form.has(`before.${id}`) || form.has(`after.${id}`))
    .map(({ id }) => ({ productId: id, beforeHours: hours(`before.${id}`), afterHours: hours(`after.${id}`) }));

  return result(() => ({ changed, added, buffers }));
}

export interface SettingsInput {
  deliveryFrom: string;
  deliveryTo: string;
  pickupBy: string;
  rentalTerms: string;
  cancellationPolicy: string;
}

export function parseSettings(form: FormData): Parsed<SettingsInput> {
  const { fail, text, result } = reader(form);
  const time = (field: string) => {
    const value = text(field);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) fail(field, "setup.error.time");
    return value;
  };
  const long = (field: string) => {
    const value = text(field);
    if (!value) fail(field, "admin.error.required");
    else if (value.length > MAX_TEXT) fail(field, "setup.error.textLong");
    return value;
  };

  const value: SettingsInput = {
    deliveryFrom: time("deliveryFrom"),
    deliveryTo: time("deliveryTo"),
    pickupBy: time("pickupBy"),
    rentalTerms: long("rentalTerms"),
    cancellationPolicy: long("cancellationPolicy"),
  };
  // `HH:mm` sorts as text.
  if (value.deliveryTo < value.deliveryFrom) fail("deliveryTo", "setup.error.timeOrder");
  return result(() => value);
}

export interface BlockInput extends Interval {
  note: string | null;
}

/** Whole Tallinn days, `from` and `to` both included, so a day of a clock change is 23 or 25 hours. */
export function parseBlock(form: FormData, now: Date): Parsed<BlockInput> {
  const { fail, text, result } = reader(form);
  const today = todayInTallinn(now);
  const from = text("from");
  const to = text("to") || from;
  const note = text("note") || null;

  if (!isLocalDate(from)) fail("from", "setup.error.date");
  if (!isLocalDate(to)) fail("to", "setup.error.date");
  else if (isLocalDate(from)) {
    if (to < from) fail("to", "setup.error.dateOrder");
    else if (to < today) fail("to", "setup.error.datePast");
    else if (diffDays(from, to) >= MAX_BLOCK_DAYS || diffDays(today, to) > MAX_BLOCK_AHEAD) {
      fail("to", "setup.error.dateFar");
    }
  }
  if (note && note.length > MAX_NOTE) fail("note", "setup.error.noteLong");

  return result(() => ({
    start: toInstant(from as ZoneDate, "00:00"),
    end: asInstant(toInstant(addDays(to as ZoneDate, 1), "00:00")),
    note,
  }));
}
