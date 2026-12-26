"use server";

import { refresh } from "next/cache";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { setStatsEmail } from "./preference";

/** The dashboard's switch: only the logged-in user's own email for a company they are linked to. */
export async function switchStatsEmail(form: FormData): Promise<void> {
  const { user, access } = await requireCompany(String(form.get("slug") ?? ""));
  await setStatsEmail(accountDb(), access.id, user.id, form.get("on") === "1");
  refresh();
}
