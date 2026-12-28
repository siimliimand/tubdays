"use server";

/** Blocking and freeing days. Each action checks the session and the link to the company itself. */
import { refresh } from "next/cache";
import type { FormState } from "@/lib/admin/forms";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { parseBlock } from "@/lib/booking-setup/forms";
import { addBlock, removeBlock } from "@/lib/booking-setup/store";
import { t, type MessageKey } from "@/lib/i18n";

const refused = (message: MessageKey = "account.error.notEditable"): FormState => ({ errors: { form: t(message) } });

/** The user's own company, when it may be changed. */
async function editable(form: FormData) {
  const { access } = await requireCompany(String(form.get("slug") ?? ""));
  return access.editable ? access : null;
}

export async function blockDays(_state: FormState, form: FormData): Promise<FormState> {
  const access = await editable(form);
  if (!access) return refused();
  const input = parseBlock(form, new Date());
  if (!input.ok) return { errors: input.errors };
  const added = await addBlock(accountDb(), access.id, String(form.get("unit") ?? ""), input.value);
  if (!added) return refused("setup.error.unitMissing");
  refresh();
  return { saved: true };
}

export async function freeDays(_state: FormState, form: FormData): Promise<FormState> {
  const access = await editable(form);
  if (!access) return refused();
  const removed = await removeBlock(accountDb(), access.id, String(form.get("block") ?? ""));
  if (!removed) return refused("setup.error.blockMissing");
  refresh();
  return { saved: true };
}
