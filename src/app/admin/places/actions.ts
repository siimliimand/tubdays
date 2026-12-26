"use server";

import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import type { FormState } from "@/lib/admin/forms";
import { createDb } from "@/lib/db/client";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { getBinding } from "@/lib/env";
import { writePlaceText } from "@/lib/places-admin/places";

export async function savePlaceText(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const result = await writePlaceText(
    createDb(getBinding("DB")),
    String(form.get("slug") ?? ""),
    String(form.get("text") ?? ""),
  );
  if (!result.ok) return { errors: { [result.field]: result.error } };
  // Expire at once, so that the public page shows the new text.
  revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });
  return { saved: true };
}
