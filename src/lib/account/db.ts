/** The D1 database itself, because `batch` writes several statements as one transaction. */
import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";

export type AccountDb = ReturnType<typeof createDb>;

export const accountDb = (): AccountDb => createDb(getBinding("DB"));
