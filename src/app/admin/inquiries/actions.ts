"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";
import { deleteInquiry } from "@/lib/inquiry/admin";

export async function removeInquiry(form: FormData): Promise<void> {
  await requireAdmin();
  await deleteInquiry(createDb(getBinding("DB")), String(form.get("id") ?? ""));
  refresh();
}
