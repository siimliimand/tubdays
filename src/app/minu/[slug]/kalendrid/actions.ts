"use server";

/** Every write to a company's calendars. Each action checks the session and the link to the company itself. */
import { revalidateTag } from "next/cache";
import type { FormState } from "@/lib/admin/forms";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { importFeedKey } from "@/lib/calendar/crypto";
import { errorText } from "@/lib/calendar/errors";
import { addFeed, removeFeed, updateFeed, type FeedResult, type Store } from "@/lib/calendar/feeds";
import { parseFeedForm } from "@/lib/calendar/forms";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { getBinding, getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";

const refused = (): FormState => ({ errors: { form: t("account.error.notEditable") } });

/** The user's own company, when it may be changed. */
async function editable(form: FormData) {
  const { access } = await requireCompany(String(form.get("slug") ?? ""));
  return access.editable ? access : null;
}

async function store(): Promise<Store | null> {
  try {
    const key = await importFeedKey((getEnv() as { FEED_KEY?: string }).FEED_KEY);
    return { db: accountDb(), d1: getBinding("DB"), key };
  } catch (error) {
    console.error(error instanceof Error ? error.message : "FEED_KEY is unusable");
    return null;
  }
}

/** The ranking changes with the calendars, so the directory is read again. */
function answer(result: FeedResult): FormState {
  if (result.ok) {
    revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });
    return { saved: true };
  }
  if ("code" in result) return { errors: { url: errorText(result.code) } };
  const reasons = { limit: "calendar.error.limit", missing: "calendar.error.missing", unit: "setup.error.unitMissing" } as const;
  return { errors: { form: t(reasons[result.reason]) } };
}

export async function addCalendar(_state: FormState, form: FormData): Promise<FormState> {
  const access = await editable(form);
  if (!access) return refused();
  const input = parseFeedForm(form, { needsUrl: true });
  if (!input.ok) return { errors: input.errors };
  const found = await store();
  if (!found) return { errors: { form: t("calendar.error.unavailable") } };
  return answer(await addFeed(found, access.id, { ...input.value, url: input.value.url! }, new Date()));
}

export async function saveCalendar(_state: FormState, form: FormData): Promise<FormState> {
  const access = await editable(form);
  if (!access) return refused();
  const input = parseFeedForm(form, { needsUrl: false });
  if (!input.ok) return { errors: input.errors };
  const found = await store();
  if (!found) return { errors: { form: t("calendar.error.unavailable") } };
  return answer(await updateFeed(found, access.id, String(form.get("feed") ?? ""), input.value, new Date()));
}

export async function removeCalendar(_state: FormState, form: FormData): Promise<FormState> {
  const access = await editable(form);
  if (!access) return refused();
  const removed = await removeFeed(accountDb(), access.id, String(form.get("feed") ?? ""));
  return answer(removed ? { ok: true } : { ok: false, reason: "missing" });
}
