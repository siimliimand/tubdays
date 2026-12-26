"use server";

/** Sending an invitation. It checks access itself, because it can be POSTed to directly. */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { accountDb } from "@/lib/account/db";
import { appOrigin } from "@/lib/account/mail";
import { requireAdmin } from "@/lib/admin/auth";
import type { FormState } from "@/lib/admin/forms";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";
import type { Refusal } from "@/lib/outreach/eligibility";
import { sendInvitation, type SendFailure } from "@/lib/outreach/send";

/** The reasons that stop any send to this company, as opposed to this attempt. */
const REFUSALS: readonly SendFailure[] = ["notUnclaimed", "noEmail", "doNotContact", "soleTrader", "recent"];
const isRefusal = (reason: SendFailure): reason is Refusal => REFUSALS.includes(reason);

export async function sendInvitationAction(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const env = getEnv();
  const companyId = String(form.get("id") ?? "");
  const result = await sendInvitation(
    { env, db: accountDb(), origin: appOrigin(env.ENVIRONMENT, (await headers()).get("host")) },
    {
      companyId,
      personal: String(form.get("personal") ?? "").replace(/\r\n?/g, "\n"),
      confirmedNotSoleTrader: form.has("notSoleTrader"),
    },
  );
  if (!result.ok) {
    const { reason } = result;
    return { errors: { form: t(isRefusal(reason) ? `outreach.refusal.${reason}` : `outreach.error.${reason}`) } };
  }
  redirect(`/admin/outreach?saadetud=${encodeURIComponent(companyId)}`);
}
