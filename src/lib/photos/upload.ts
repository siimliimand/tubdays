/** What the upload answers and the browser shows. */
import type { AddResult } from "./store";

export type UploadError = Extract<AddResult, { ok: false }>["reason"] | "rights" | "login" | "forbidden";
