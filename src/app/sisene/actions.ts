"use server";

/** Public: anyone can POST to these, so every check is here. */
import { waitUntil } from "cloudflare:workers";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/components/account/ActionForm";
import { accountDb } from "@/lib/account/db";
import { refuseRobots } from "@/lib/account/guard";
import { appOrigin } from "@/lib/account/mail";
import { startSession } from "@/lib/account/session";
import { consumeLoginToken, findUser, sendLoginLink } from "@/lib/account/users";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";

export async function requestLogin(_state: ActionState, form: FormData): Promise<ActionState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { errors: { email: t("admin.error.email") } };
  const refused = await refuseRobots(form, "login");
  if (refused) return { error: t(`account.error.${refused}`) };

  const db = accountDb();
  const origin = appOrigin(getEnv().ENVIRONMENT, (await headers()).get("host"));
  // After the answer, so that neither it nor its timing says whether the address has an account.
  waitUntil(
    (async () => {
      const user = await findUser(db, email.data);
      if (user) await sendLoginLink(db, user, origin, new Date());
    })().catch((error: unknown) => console.error("Login link failed", error instanceof Error ? error.name : error)),
  );
  return { notice: t("account.login.sent") };
}

/** The button behind the emailed link. Only this POST uses the link up, so a mail scanner's GET doesn't. */
export async function confirmLogin(form: FormData): Promise<void> {
  const userId = await consumeLoginToken(accountDb(), String(form.get("token") ?? ""), new Date());
  if (!userId) redirect("/sisene?link=expired");
  await startSession(userId);
  redirect("/minu");
}
