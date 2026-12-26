"use server";

/** Public: the signature of the link is the whole access check, so it is verified again here. */
import { notFound, redirect } from "next/navigation";
import { accountDb } from "@/lib/account/db";
import { getEnv } from "@/lib/env";
import { linkKey } from "@/lib/outreach/config";
import { offPath, readOffLink } from "@/lib/outreach/links";
import { offState, stopEmails } from "@/lib/outreach/off";

export async function confirmOff(form: FormData): Promise<void> {
  const key = linkKey(getEnv());
  const target =
    (await readOffLink(key, {
      firma: form.get("firma") ?? undefined,
      kasutaja: form.get("kasutaja") ?? undefined,
      s: form.get("s") ?? undefined,
    })) ?? notFound();
  const db = accountDb();
  if (!(await offState(db, target))) notFound();
  await stopEmails(db, target);
  redirect(await offPath(key!, target));
}
