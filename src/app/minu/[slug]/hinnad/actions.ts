"use server";

/** Saving confirmed prices. The action checks the session and the link to the company itself. */
import { revalidateTag } from "next/cache";
import { todayInTallinn } from "@/lib/admin/dates";
import type { FormState } from "@/lib/admin/forms";
import { getCompanyDetail } from "@/lib/admin/queries";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { parseRates, readRates, saveRates } from "@/lib/estimate/rates";
import { t } from "@/lib/i18n";

export async function saveCompanyRates(_state: FormState, form: FormData): Promise<FormState> {
  const { user, access } = await requireCompany(String(form.get("slug") ?? ""));
  const db = accountDb();
  const detail = access.editable ? await getCompanyDetail(db, access.id) : null;
  if (!detail) return { errors: { form: t("account.error.notEditable") } };

  const input = parseRates(form, detail.products, (await readRates(db, access.id)).extras);
  if (!input.ok) return { errors: input.errors };
  await saveRates(db, detail, user.id, input.value, todayInTallinn());
  revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });
  return { saved: true };
}
