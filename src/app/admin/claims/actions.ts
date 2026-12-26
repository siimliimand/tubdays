"use server";

/** The admin's side of claims. Each action checks access itself, because it can be POSTed to directly. */
import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import type { FormState } from "@/lib/admin/forms";
import { approveClaim, rejectRequest, removePage, unlinkUser, type AdminResult } from "@/lib/account/claim";
import { accountDb } from "@/lib/account/db";
import { appOrigin } from "@/lib/account/mail";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

function finish(result: AdminResult): FormState {
  // A claim whose email failed has still changed the company.
  if (result.ok || result.reason === "mail") revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });
  return result.ok ? { saved: true } : { errors: { form: t(`account.admin.${result.reason}`) } };
}

export async function approveRequest(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const email = z.email().safeParse(field(form, "email"));
  if (!email.success) return { errors: { email: t("admin.error.email") } };
  const origin = appOrigin(getEnv().ENVIRONMENT, (await headers()).get("host"));
  return finish(await approveClaim(accountDb(), field(form, "id"), email.data, origin));
}

export async function rejectClaimRequest(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  return finish(await rejectRequest(accountDb(), field(form, "id")));
}

export async function carryOutRemoval(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  if (!form.has("confirm")) return { errors: { confirm: t("admin.error.confirm") } };
  return finish(await removePage(accountDb(), field(form, "id")));
}

export async function removeAccess(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  if (!form.has("confirm")) return { errors: { confirm: t("admin.error.confirm") } };
  return finish(await unlinkUser(accountDb(), field(form, "companyId"), field(form, "userId")));
}
