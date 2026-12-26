"use server";

/** Order and deletion. Each action checks the session and the link to the company itself. */
import { revalidateTag } from "next/cache";
import type { FormState } from "@/lib/admin/forms";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";
import { deletePhoto, movePhoto } from "@/lib/photos/store";

/** The user's own company, when it may be changed. */
async function editable(form: FormData) {
  const { access } = await requireCompany(String(form.get("slug") ?? ""));
  return access.editable ? access : null;
}

const refused = (): FormState => ({ errors: { form: t("account.error.notEditable") } });

function saved(): FormState {
  revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });
  return { saved: true };
}

export async function moveCompanyPhoto(_state: FormState, form: FormData): Promise<FormState> {
  const access = await editable(form);
  if (!access) return refused();
  await movePhoto(accountDb(), access.id, String(form.get("photo")), form.get("step") === "-1" ? -1 : 1);
  return saved();
}

export async function deleteCompanyPhoto(_state: FormState, form: FormData): Promise<FormState> {
  const access = await editable(form);
  if (!access) return refused();
  await deletePhoto({ db: accountDb(), files: getBinding("FILES") }, access.id, String(form.get("photo")));
  return saved();
}
