"use server";

/** The company's decisions. Each action checks the session and the link to the company itself. */
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import type { FormState } from "@/lib/admin/forms";
import { addManualBooking, decideBooking, DECISIONS } from "@/lib/booking/manage";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";

const dashboard = (slug: string) => `/minu/${encodeURIComponent(slug)}`;

export async function decide(form: FormData): Promise<void> {
  const { access } = await requireCompany(String(form.get("slug") ?? ""));
  if (!access.editable) redirect(dashboard(access.slug));
  const decision = DECISIONS.find((value) => value === form.get("decision"));
  const result = decision
    ? await decideBooking(
        accountDb(),
        getEnv(),
        access.id,
        { id: String(form.get("id") ?? ""), decision, reason: String(form.get("reason") ?? "") },
        new Date(),
      )
    : "refused";
  redirect(`${dashboard(access.slug)}/broneeringud?tulemus=${result}`);
}

export async function addBooking(_state: FormState, form: FormData): Promise<FormState> {
  const { access } = await requireCompany(String(form.get("slug") ?? ""));
  if (!access.editable) return { errors: { form: t("account.error.notEditable") } };
  const result = await addManualBooking(accountDb(), getEnv(), access.id, form, new Date());
  if (!result.ok) return { errors: result.errors };
  refresh();
  return { saved: true };
}
