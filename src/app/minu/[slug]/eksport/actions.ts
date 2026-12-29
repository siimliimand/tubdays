"use server";

/** Every write to a company's export links and clashes. Each action checks the session and the link to the company. */
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/lib/admin/forms";
import { appOrigin } from "@/lib/account/mail";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { dismissClash } from "@/lib/calendar-export/clashes";
import { createExport, revokeExport } from "@/lib/calendar-export/links";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";

export interface LinkState extends FormState {
  /** The new link. It can't be shown again. */
  url?: string;
}

const refused = (): FormState => ({ errors: { form: t("account.error.notEditable") } });

/** The user's own company, when it may be changed. */
async function editable(form: FormData) {
  const { access } = await requireCompany(String(form.get("slug") ?? ""));
  return access.editable ? access : null;
}

const pathOf = (slug: string) => `/minu/${encodeURIComponent(slug)}/eksport`;

export async function createLink(_state: LinkState, form: FormData): Promise<LinkState> {
  const access = await editable(form);
  if (!access) return refused();
  const unitId = String(form.get("unit") ?? "") || null;
  const token = await createExport(accountDb(), access.id, unitId, new Date());
  if (!token) return { errors: { form: t("export.error.missing") } };
  revalidatePath(pathOf(access.slug));
  const origin = appOrigin(getEnv().ENVIRONMENT, (await headers()).get("host"));
  return { url: `${origin}/ical/${token}.ics` };
}

export async function removeLink(_state: FormState, form: FormData): Promise<FormState> {
  const access = await editable(form);
  if (!access) return refused();
  const removed = await revokeExport(accountDb(), access.id, String(form.get("link") ?? ""));
  if (!removed) return { errors: { form: t("export.error.missing") } };
  revalidatePath(pathOf(access.slug));
  return { saved: true };
}

export async function dismissBookingClash(_state: FormState, form: FormData): Promise<FormState> {
  const access = await editable(form);
  if (!access) return refused();
  const dismissed = await dismissClash(accountDb(), access.id, String(form.get("booking") ?? ""), new Date());
  if (!dismissed) return { errors: { form: t("export.error.missing") } };
  revalidatePath(`/minu/${encodeURIComponent(access.slug)}`);
  revalidatePath(`/minu/${encodeURIComponent(access.slug)}/broneeringud`);
  return { saved: true };
}
