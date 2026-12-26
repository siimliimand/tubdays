/** Checks on an uploaded CSV file. Safe to import in client components. */
import type { MessageKey } from "@/lib/i18n";

/** 1 MB. Stays under the framework's 1 MiB limit for the whole server action request. */
export const MAX_CSV_BYTES = 1_000_000;

export type CsvUpload = { ok: true; csv: string } | { ok: false; error: MessageKey };

export async function readCsvUpload(file: FormDataEntryValue | null): Promise<CsvUpload> {
  if (!file || typeof file === "string" || !file.size) return { ok: false, error: "admin.import.noFile" };
  if (file.size > MAX_CSV_BYTES) return { ok: false, error: "admin.import.tooLarge" };

  let csv: string;
  try {
    csv = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    return { ok: false, error: "admin.import.notUtf8" };
  }
  // NUL bytes mean UTF-16; U+FFFD means letters were already lost in an earlier conversion.
  if (csv.includes("\0") || csv.includes("\uFFFD")) return { ok: false, error: "admin.import.notUtf8" };
  return { ok: true, csv };
}
