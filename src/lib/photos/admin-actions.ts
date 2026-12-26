"use server";

import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import type { FormState } from "@/lib/admin/forms";
import { createDb } from "@/lib/db/client";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { getBinding } from "@/lib/env";
import { deletePhoto } from "./store";

export async function removePhotoAsAdmin(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const stores = { db: createDb(getBinding("DB")), files: getBinding("FILES") };
  await deletePhoto(stores, String(form.get("id")), String(form.get("photo")));
  revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });
  return { saved: true };
}
