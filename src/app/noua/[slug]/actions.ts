"use server";

/** Public: anyone can POST to these, so every check is here or in `src/lib/account/claim.ts`. */
import { revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/account/ActionForm";
import { claimTarget, requestCode, requestManualClaim, verifyCode } from "@/lib/account/claim";
import { accountDb } from "@/lib/account/db";
import { parseManualClaim } from "@/lib/account/forms";
import { refuseRobots } from "@/lib/account/guard";
import { CLAIM_COOKIE, COOKIE_OPTIONS, startSession } from "@/lib/account/session";
import { CODE_TTL_MS } from "@/lib/account/tokens";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { t } from "@/lib/i18n";

const slugOf = (form: FormData) => String(form.get("slug") ?? "");
const unavailable = (): ActionState => ({ error: t("account.error.unavailable") });

export async function sendClaimCode(_state: ActionState, form: FormData): Promise<ActionState> {
  if (!form.has("terms")) return { errors: { terms: t("account.error.terms") } };
  const refused = await refuseRobots(form, "claim");
  if (refused) return { error: t(`account.error.${refused}`) };

  const db = accountDb();
  const target = await claimTarget(db, slugOf(form));
  if (!target) return unavailable();
  const jar = await cookies();
  const result = await requestCode(db, target, jar.get(CLAIM_COOKIE)?.value);
  if (!result.ok) return { error: t(`account.error.${result.reason}`) };

  jar.set(CLAIM_COOKIE, result.browserToken, { ...COOKIE_OPTIONS, maxAge: CODE_TTL_MS / 1000 });
  redirect(`/noua/${encodeURIComponent(target.slug)}`);
}

export async function confirmClaimCode(_state: ActionState, form: FormData): Promise<ActionState> {
  const db = accountDb();
  const target = await claimTarget(db, slugOf(form));
  if (!target) return unavailable();
  if (target.status !== "unclaimed") return { error: t("account.error.taken") };

  const browserToken = (await cookies()).get(CLAIM_COOKIE)?.value;
  const code = String(form.get("code") ?? "").replace(/\s/g, "");
  const result = browserToken
    ? await verifyCode(db, target, browserToken, code)
    : { ok: false as const, reason: "expired" as const };
  if (!result.ok) {
    const messages = { wrong: "account.error.code", expired: "account.error.codeExpired", taken: "account.error.taken" };
    return { error: t(messages[result.reason] as Parameters<typeof t>[0]) };
  }

  await startSession(result.userId);
  (await cookies()).set(CLAIM_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
  // The page's badge and claim link change.
  revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });
  redirect(`/minu/${encodeURIComponent(target.slug)}`);
}

export async function sendManualClaim(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = parseManualClaim(form);
  if (!input.ok) return { errors: input.errors };
  const refused = await refuseRobots(form, "claim");
  if (refused) return { error: t(`account.error.${refused}`) };

  const db = accountDb();
  const target = await claimTarget(db, slugOf(form));
  if (!target || target.status !== "unclaimed") return unavailable();
  await requestManualClaim(db, target.id, input.value);
  return { notice: t("account.claim.received") };
}
