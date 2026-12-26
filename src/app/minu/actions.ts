"use server";

/** Every dashboard write. Each action checks the session and the link to the company itself. */
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { todayInTallinn } from "@/lib/admin/dates";
import type { FormState } from "@/lib/admin/forms";
import { getCompanyDetail } from "@/lib/admin/queries";
import { requestRemoval } from "@/lib/account/claim";
import { accountDb } from "@/lib/account/db";
import { acceptTerms, confirmPrices, hidePrices, saveCompanyOffer, saveContacts } from "@/lib/account/edit";
import { parseCompanyContacts, parseCompanyOffer } from "@/lib/account/forms";
import { endSession, requireCompany } from "@/lib/account/session";
import { companySource } from "@/lib/account/source";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { t } from "@/lib/i18n";

const slugOf = (form: FormData) => String(form.get("slug") ?? "");
const refused = (): FormState => ({ errors: { form: t("account.error.notEditable") } });

/** Changes show on the public pages at once. */
function saved(): FormState {
  revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });
  return { saved: true };
}

/** The user's own company in full, when it may be changed. */
async function editable(form: FormData) {
  const { user, access } = await requireCompany(slugOf(form));
  if (!access.editable) return null;
  const db = accountDb();
  const detail = await getCompanyDetail(db, access.id);
  return detail && { db, user, detail };
}

export async function acceptCompanyTerms(_state: FormState, form: FormData): Promise<FormState> {
  const { user, access } = await requireCompany(slugOf(form));
  if (access.status !== "claimed") return refused();
  if (!form.has("accept")) return { errors: { accept: t("account.error.terms") } };
  await acceptTerms(accountDb(), access.id, user.id);
  redirect(`/minu/${encodeURIComponent(access.slug)}`);
}

export async function saveCompanyContacts(_state: FormState, form: FormData): Promise<FormState> {
  const found = await editable(form);
  if (!found) return refused();
  const { db, user, detail } = found;
  const today = todayInTallinn();
  const input = parseCompanyContacts(form, detail.company, today);
  if (!input.ok) return { errors: input.errors };
  await saveContacts(db, detail, user.id, input.value, today);
  return saved();
}

export async function saveCompanyPrices(_state: FormState, form: FormData): Promise<FormState> {
  const found = await editable(form);
  if (!found) return refused();
  const { db, user, detail } = found;
  const today = todayInTallinn();
  const input = parseCompanyOffer(form, today, companySource(detail.company.slug), detail.prices);
  if (!input.ok) return { errors: input.errors };
  const result = await saveCompanyOffer(db, detail, user.id, input.value, today);
  return result.ok ? saved() : { errors: result.errors };
}

export async function confirmCompanyPrices(_state: FormState, form: FormData): Promise<FormState> {
  const found = await editable(form);
  if (!found) return refused();
  await confirmPrices(found.db, found.detail, found.user.id, todayInTallinn());
  return saved();
}

export async function hideCompanyPrices(_state: FormState, form: FormData): Promise<FormState> {
  const found = await editable(form);
  if (!found) return refused();
  await hidePrices(found.db, found.detail, found.user.id);
  return saved();
}

export async function askRemoval(_state: FormState, form: FormData): Promise<FormState> {
  const { user, access } = await requireCompany(slugOf(form));
  // Terms are about editing; asking to be taken down doesn't wait for them.
  if (access.status !== "claimed") return refused();
  if (!form.has("confirm")) return { errors: { confirm: t("admin.error.confirm") } };
  const db = accountDb();
  const detail = await getCompanyDetail(db, access.id);
  if (!detail) return refused();
  const reason = String(form.get("reason") ?? "").trim().slice(0, 1000);
  await requestRemoval(db, detail.company, user, reason || null);
  redirect(`/minu/${encodeURIComponent(access.slug)}`);
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/sisene");
}
