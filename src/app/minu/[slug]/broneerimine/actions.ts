"use server";

/** Every write of the booking settings page. Each action checks the session and the link to the company. */
import { refresh } from "next/cache";
import type { FormState } from "@/lib/admin/forms";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { parseSettings, parseUnits } from "@/lib/booking-setup/forms";
import { readInventory, saveSettings, saveUnits, setEnabled } from "@/lib/booking-setup/store";
import { t } from "@/lib/i18n";

const refused = (): FormState => ({ errors: { form: t("account.error.notEditable") } });

/** The user's own company, when it may be changed. */
async function editable(form: FormData) {
  const { user, access } = await requireCompany(String(form.get("slug") ?? ""));
  return access.editable ? { user, access } : null;
}

function saved(): FormState {
  refresh();
  return { saved: true };
}

export async function saveCompanyUnits(_state: FormState, form: FormData): Promise<FormState> {
  const found = await editable(form);
  if (!found) return refused();
  const db = accountDb();
  const { products, units } = await readInventory(db, found.access.id);
  const input = parseUnits(form, products.filter((product) => product.active), units);
  if (!input.ok) return { errors: input.errors };
  await saveUnits(db, found.access.id, found.user.id, input.value);
  return saved();
}

export async function saveBookingSettings(_state: FormState, form: FormData): Promise<FormState> {
  const found = await editable(form);
  if (!found) return refused();
  const input = parseSettings(form);
  if (!input.ok) return { errors: input.errors };
  await saveSettings(accountDb(), found.access.id, found.user.id, input.value);
  return saved();
}

/** The submit button says which way. */
export async function switchBooking(_state: FormState, form: FormData): Promise<FormState> {
  const found = await editable(form);
  if (!found) return refused();
  const result = await setEnabled(accountDb(), found.access.id, found.user.id, form.get("enabled") === "on");
  if (!result.ok) return { errors: { form: t("setup.error.notReady") } };
  return saved();
}
