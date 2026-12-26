"use server";

/** Every admin write. Each action checks access itself, because it can be POSTed to directly. */
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import { saveDetails, saveOffer, saveOutreach, withdrawCompany, type WriteResult } from "@/lib/admin/companies";
import { todayInTallinn } from "@/lib/admin/dates";
import { parseDetails, parseOffer, parseOutreach, type FormState, type ImportState } from "@/lib/admin/forms";
import { d1Runner } from "@/lib/admin/runner";
import { readCsvUpload } from "@/lib/admin/upload";
import { createDb } from "@/lib/db/client";
import { runImport } from "@/lib/db/import/run";
import { DIRECTORY_CACHE_TAG } from "@/lib/directory/types";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";

const db = () => createDb(getBinding("DB"));
const companyId = (form: FormData) => String(form.get("id") ?? "");
/** Expire at once: a removed company must not be served even one more time. */
const revalidateDirectory = () => revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 });

function finish(result: WriteResult): FormState {
  if (!result.ok) return { errors: result.errors };
  revalidateDirectory();
  return { saved: true };
}

export async function saveCompanyDetails(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const input = parseDetails(form, todayInTallinn());
  if (!input.ok) return { errors: input.errors };
  return finish(await saveDetails(db(), companyId(form), input.value));
}

export async function saveCompanyOffer(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const input = parseOffer(form, todayInTallinn());
  if (!input.ok) return { errors: input.errors };
  return finish(await saveOffer(db(), companyId(form), input.value));
}

/** Hides or removes a company. The submit button says which. */
export async function withdrawFromPublic(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const status = form.get("status");
  if (status !== "hidden" && status !== "removed") return { errors: { form: t("admin.error.choice") } };
  if (!form.has("confirm")) return { errors: { confirm: t("admin.error.confirm") } };
  return finish(await withdrawCompany(db(), companyId(form), status));
}

export async function saveCompanyOutreach(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const input = parseOutreach(form, todayInTallinn());
  if (!input.ok) return { errors: input.errors };
  return finish(await saveOutreach(db(), companyId(form), input.value));
}

/** Previews an upload, or imports it when `intent` is `apply`. The plan is worked out afresh each time. */
export async function importCompanies(_state: ImportState, form: FormData): Promise<ImportState> {
  await requireAdmin();
  const upload = await readCsvUpload(form.get("file"));
  if (!upload.ok) return { error: t(upload.error) };

  const applied = form.get("intent") === "apply";
  try {
    const report = await runImport(upload.csv, d1Runner(getBinding("DB")), { dryRun: !applied });
    if (applied && report.statementCount) revalidateDirectory();
    return { report, applied };
  } catch (error) {
    console.error("CSV import failed", error);
    // Only the admin sees this, and the database's message says which row to fix.
    return { error: `${t("admin.failed")} (${error instanceof Error ? error.message : error})` };
  }
}
