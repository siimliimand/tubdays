"use server";

/** The admin's pilot switch. The action checks access itself, because it can be POSTed to directly. */
import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import type { FormState } from "@/lib/admin/forms";
import { accountDb } from "@/lib/account/db";
import { t } from "@/lib/i18n";
import { setAllowed } from "./store";

export async function saveBookingPilot(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const found = await setAllowed(accountDb(), String(form.get("id") ?? ""), form.has("allowed"));
  if (!found) return { errors: { form: t("admin.error.companyMissing") } };
  refresh();
  return { saved: true };
}
